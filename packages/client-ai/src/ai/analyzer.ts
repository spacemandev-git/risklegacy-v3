/**
 * Game State Analyzer
 *
 * Analyzes the current game state to identify
 * opportunities, threats, and strategic positions.
 */

import type { TerritoryId, PlayerId, TerritoryState } from '@risklegacy/shared';
import type { ObservedGameState } from '../observer.js';

export interface TerritoryAnalysis {
	territoryId: TerritoryId;
	owner: PlayerId | null;
	troops: number;
	strategicValue: number;
	vulnerabilityScore: number;
	expansionPotential: number;
}

export interface PlayerAnalysis {
	playerId: PlayerId;
	territoryCount: number;
	troopCount: number;
	threatLevel: number;
	position: 'leading' | 'competitive' | 'trailing' | 'critical';
	isNeighbor: boolean;
}

export interface GameAnalysis {
	// Overall game state
	myPosition: PlayerAnalysis;
	opponents: PlayerAnalysis[];
	
	// Board analysis
	myTerritories: TerritoryAnalysis[];
	threatTerritories: TerritoryAnalysis[];
	opportunityTerritories: TerritoryAnalysis[];
	
	// Strategic recommendations
	primaryThreat: PlayerId | null;
	primaryTarget: PlayerId | null;
	fortifyPriority: TerritoryId[];
	attackTargets: TerritoryId[];
}

export class GameAnalyzer {
	/**
	 * Perform full game state analysis
	 */
	analyze(state: ObservedGameState): GameAnalysis {
		const myPlayerId = state.myPlayerId;
		if (!myPlayerId) {
			throw new Error('Cannot analyze without player ID');
		}

		// Analyze all players
		const playerAnalyses = this.analyzeAllPlayers(state);
		const myAnalysis = playerAnalyses.find(p => p.playerId === myPlayerId)!;
		const opponents = playerAnalyses.filter(p => p.playerId !== myPlayerId);

		// Analyze territories
		const territoryAnalyses = this.analyzeAllTerritories(state, myPlayerId);
		const myTerritories = territoryAnalyses.filter(t => t.owner === myPlayerId);
		const threatTerritories = territoryAnalyses
			.filter(t => t.owner !== myPlayerId && t.vulnerabilityScore < 0.3)
			.sort((a, b) => b.troops - a.troops);
		const opportunityTerritories = territoryAnalyses
			.filter(t => t.owner !== myPlayerId && t.vulnerabilityScore > 0.7)
			.sort((a, b) => b.expansionPotential - a.expansionPotential);

		// Identify primary threat (leading player who's not me)
		const leadingOpponent = opponents
			.filter(p => p.position === 'leading' || p.position === 'competitive')
			.sort((a, b) => b.threatLevel - a.threatLevel)[0];

		// Identify primary target (weakest neighbor or strategic target)
		const weakestNeighbor = opponents
			.filter(p => p.isNeighbor)
			.sort((a, b) => a.troopCount - b.troopCount)[0];

		// Fortification priorities (weak borders)
		const fortifyPriority = myTerritories
			.filter(t => t.vulnerabilityScore > 0.5)
			.sort((a, b) => b.vulnerabilityScore - a.vulnerabilityScore)
			.map(t => t.territoryId);

		// Attack targets
		const attackTargets = opportunityTerritories
			.slice(0, 5)
			.map(t => t.territoryId);

		return {
			myPosition: myAnalysis,
			opponents,
			myTerritories,
			threatTerritories,
			opportunityTerritories,
			primaryThreat: leadingOpponent?.playerId || null,
			primaryTarget: weakestNeighbor?.playerId || null,
			fortifyPriority,
			attackTargets
		};
	}

	/**
	 * Analyze all players
	 */
	private analyzeAllPlayers(state: ObservedGameState): PlayerAnalysis[] {
		const playerStats = new Map<PlayerId, { territories: number; troops: number }>();

		// Count territories and troops for each player
		for (const [_, territory] of state.territories) {
			const owner = territory.owner;
			if (!owner) continue;

			const stats = playerStats.get(owner) || { territories: 0, troops: 0 };
			stats.territories++;
			stats.troops += territory.troops;
			playerStats.set(owner, stats);
		}

		// Calculate threat levels and positions
		const analyses: PlayerAnalysis[] = [];
		const maxTerritories = Math.max(...[...playerStats.values()].map(s => s.territories));
		const maxTroops = Math.max(...[...playerStats.values()].map(s => s.troops));

		for (const [playerId, stats] of playerStats) {
			// Threat level combines territory control and troop strength
			const territoryRatio = stats.territories / maxTerritories;
			const troopRatio = stats.troops / maxTroops;
			const threatLevel = (territoryRatio * 0.6) + (troopRatio * 0.4);

			// Position based on threat level
			let position: PlayerAnalysis['position'];
			if (territoryRatio > 0.35) {
				position = 'leading';
			} else if (territoryRatio > 0.2) {
				position = 'competitive';
			} else if (territoryRatio > 0.1) {
				position = 'trailing';
			} else {
				position = 'critical';
			}

			// Check if neighbor (shares border)
			// Note: Would need adjacency data for accurate check
			const isNeighbor = playerId !== state.myPlayerId;

			analyses.push({
				playerId,
				territoryCount: stats.territories,
				troopCount: stats.troops,
				threatLevel,
				position,
				isNeighbor
			});
		}

		return analyses;
	}

	/**
	 * Analyze all territories
	 */
	private analyzeAllTerritories(
		state: ObservedGameState,
		myPlayerId: PlayerId
	): TerritoryAnalysis[] {
		const analyses: TerritoryAnalysis[] = [];

		for (const [_, territory] of state.territories) {
			const analysis = this.analyzeTerritory(state, territory, myPlayerId);
			analyses.push(analysis);
		}

		return analyses;
	}

	/**
	 * Analyze a single territory
	 */
	private analyzeTerritory(
		_state: ObservedGameState,
		territory: TerritoryState,
		myPlayerId: PlayerId
	): TerritoryAnalysis {
		const isMine = territory.owner === myPlayerId;

		// Strategic value based on various factors
		let strategicValue = 0.5; // Base value

		// Cities add value
		if (territory.city) {
			strategicValue += territory.city.type === 'major' ? 0.3 : 0.15;
		}

		// HQ adds significant value
		if (territory.hq) {
			strategicValue += territory.hq.owner === myPlayerId ? 0.5 : 0.2;
		}

		// Vulnerability (how easy to capture/lose)
		// Higher = more vulnerable
		let vulnerabilityScore = 0.5;
		if (territory.troops < 3) {
			vulnerabilityScore += 0.3;
		} else if (territory.troops > 6) {
			vulnerabilityScore -= 0.3;
		}

		// Expansion potential (value of capturing)
		let expansionPotential = 0.5;
		if (!isMine) {
			// Territories with few troops are good targets
			if (territory.troops <= 2) {
				expansionPotential += 0.3;
			}
			// Cities make better targets
			if (territory.city) {
				expansionPotential += 0.2;
			}
		} else {
			expansionPotential = 0; // Already mine
		}

		return {
			territoryId: territory.territoryId,
			owner: territory.owner,
			troops: territory.troops,
			strategicValue: Math.min(1, Math.max(0, strategicValue)),
			vulnerabilityScore: Math.min(1, Math.max(0, vulnerabilityScore)),
			expansionPotential: Math.min(1, Math.max(0, expansionPotential))
		};
	}

	/**
	 * Calculate optimal troop distribution for recruitment
	 */
	calculateRecruitmentDistribution(
		analysis: GameAnalysis,
		troopsToPlace: number
	): Map<TerritoryId, number> {
		const distribution = new Map<TerritoryId, number>();

		if (troopsToPlace === 0 || analysis.myTerritories.length === 0) {
			return distribution;
		}

		// Strategy: Prioritize fortifying vulnerable high-value territories
		const priorities = analysis.fortifyPriority.slice(0, 5);

		if (priorities.length === 0) {
			// Fallback: place all on weakest territory
			const weakest = analysis.myTerritories
				.sort((a, b) => a.troops - b.troops)[0];
			if (weakest) {
				distribution.set(weakest.territoryId, troopsToPlace);
			}
			return distribution;
		}

		// Distribute troops based on vulnerability
		let remaining = troopsToPlace;
		for (const territoryId of priorities) {
			if (remaining <= 0) break;

			const territory = analysis.myTerritories.find(t => t.territoryId === territoryId);
			if (!territory) continue;

			// More vulnerable territories get more troops
			const allocation = Math.ceil(remaining * territory.vulnerabilityScore);
			const actualAllocation = Math.min(allocation, remaining);

			if (actualAllocation > 0) {
				distribution.set(territoryId, actualAllocation);
				remaining -= actualAllocation;
			}
		}

		// If there's still remaining, add to first priority
		if (remaining > 0 && priorities.length > 0) {
			const firstPriority = priorities[0];
			if (firstPriority) {
				const existing = distribution.get(firstPriority) || 0;
				distribution.set(firstPriority, existing + remaining);
			}
		}

		return distribution;
	}

	/**
	 * Evaluate an attack opportunity
	 */
	evaluateAttack(
		fromTerritory: TerritoryState,
		toTerritory: TerritoryState,
		analysis: GameAnalysis
	): {
		recommended: boolean;
		confidence: number;
		reason: string;
	} {
		// Basic checks
		if (fromTerritory.troops < 2) {
			return { recommended: false, confidence: 1, reason: 'Not enough troops to attack' };
		}

		if (fromTerritory.owner === toTerritory.owner) {
			return { recommended: false, confidence: 1, reason: 'Cannot attack own territory' };
		}

		// Calculate odds
		const attackerAdvantage = fromTerritory.troops - toTerritory.troops - 1;
		let confidence = 0.5 + (attackerAdvantage * 0.1);

		// Adjust for strategic value
		const targetAnalysis = analysis.opportunityTerritories
			.find(t => t.territoryId === toTerritory.territoryId);

		if (targetAnalysis) {
			confidence += targetAnalysis.strategicValue * 0.2;
		}

		// HQ capture is high priority
		if (toTerritory.hq) {
			confidence += 0.2;
		}

		confidence = Math.min(1, Math.max(0, confidence));

		const recommended = confidence > 0.5 && attackerAdvantage >= 1;
		const reason = recommended
			? `Good odds with ${attackerAdvantage} troop advantage`
			: attackerAdvantage < 1
				? 'Insufficient troop advantage'
				: 'Low confidence in success';

		return { recommended, confidence, reason };
	}

	/**
	 * Evaluate attack with territory IDs
	 */
	evaluateAttackById(
		fromTerritoryId: TerritoryId,
		toTerritoryId: TerritoryId,
		state: ObservedGameState,
		analysis: GameAnalysis
	): {
		recommended: boolean;
		confidence: number;
		reason: string;
	} {
		const fromTerritory = state.territories.get(fromTerritoryId);
		const toTerritory = state.territories.get(toTerritoryId);

		if (!fromTerritory || !toTerritory) {
			return { recommended: false, confidence: 0, reason: 'Territory not found' };
		}

		return this.evaluateAttack(fromTerritory, toTerritory, analysis);
	}
}
