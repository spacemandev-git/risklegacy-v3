/**
 * AI Decision Engine
 *
 * Combines game analysis, RAG memories, and personality
 * to make strategic decisions.
 */

import type {
	GameAction,
	PlayerId,
	TerritoryId,
	RecruitAction,
	AttackAction,
	EndTurnAction
} from '@risklegacy/shared';
import type { ObservedGameState } from '../observer.js';
import { GameAnalyzer, type GameAnalysis } from './analyzer.js';
import { Personality, type PersonalityType, createRandomPersonality } from './personality.js';
import { RAGQueryInterface, type QueryResult } from '../rag/query.js';

export interface DecisionContext {
	gameState: ObservedGameState;
	analysis: GameAnalysis;
	memories?: QueryResult | undefined;
}

export interface Decision {
	action: GameAction;
	confidence: number;
	reasoning: string[];
}

export interface DecisionEngineConfig {
	personalityType?: PersonalityType;
	thinkTimeMs?: number;
	useRAG?: boolean;
	debug?: boolean;
}

export class DecisionEngine {
	private analyzer: GameAnalyzer;
	private personality: Personality;
	private ragQuery: RAGQueryInterface | null;
	private config: Required<DecisionEngineConfig>;

	constructor(
		ragQuery: RAGQueryInterface | null = null,
		config: DecisionEngineConfig = {}
	) {
		this.analyzer = new GameAnalyzer();
		this.personality = config.personalityType
			? new Personality(config.personalityType)
			: createRandomPersonality();
		this.ragQuery = config.useRAG !== false ? ragQuery : null;
		this.config = {
			personalityType: config.personalityType || this.personality.type,
			thinkTimeMs: config.thinkTimeMs ?? 500,
			useRAG: config.useRAG ?? true,
			debug: config.debug ?? false
		};
	}

	/**
	 * Make a decision based on current game state
	 */
	async decide(state: ObservedGameState): Promise<Decision | null> {
		if (!state.isMyTurn) {
			return null;
		}

		// Analyze the game state
		const analysis = this.analyzer.analyze(state);

		// Query RAG for relevant memories
		let memories: QueryResult | undefined;
		if (this.ragQuery && analysis.primaryTarget) {
			memories = await this.ragQuery.queryForAttack(
				state.myPlayerId!,
				analysis.primaryTarget
			);
		}

		const context: DecisionContext = { gameState: state, analysis, memories };

		// Update personality mood
		this.updateMood(state, analysis);

		// Make decision based on turn phase
		switch (state.turnPhase) {
			case 'recruit':
				return this.decideRecruit(context);

			case 'attack':
				return this.decideAttack(context);

			case 'maneuver':
				return this.decideManeuver(context);

			default:
				return this.decideEndTurn(context);
		}
	}

	/**
	 * Decide troop recruitment
	 */
	private decideRecruit(context: DecisionContext): Decision {
		const { gameState, analysis } = context;
		const reasoning: string[] = [];

		const troopsToPlace = gameState.troopsToPlace;
		if (troopsToPlace === 0) {
			reasoning.push('No troops to place');
			return {
				action: { type: 'end_turn' } as EndTurnAction,
				confidence: 1,
				reasoning
			};
		}

		reasoning.push(`Placing ${troopsToPlace} troops`);

		// Calculate distribution based on analysis and personality
		const distribution = this.analyzer.calculateRecruitmentDistribution(
			analysis,
			troopsToPlace
		);

		// Personality adjustment
		const modifiers = this.personality.getModifiers();
		if (modifiers.defenseThresholdModifier > 0.2) {
			reasoning.push('Prioritizing defense due to personality');
		}

		// Convert to placements
		const placements: { territoryId: TerritoryId; troops: number }[] = [];
		for (const [territoryId, troops] of distribution) {
			if (troops > 0) {
				placements.push({ territoryId, troops });
				reasoning.push(`${troops} troops to ${territoryId}`);
			}
		}

		if (placements.length === 0) {
			// Fallback: place all on first owned territory
			const firstTerritory = analysis.myTerritories[0];
			if (firstTerritory) {
				placements.push({
					territoryId: firstTerritory.territoryId,
					troops: troopsToPlace
				});
				reasoning.push(`Fallback: all troops to ${firstTerritory.territoryId}`);
			}
		}

		const action: RecruitAction = { type: 'recruit', placements };

		return {
			action,
			confidence: 0.8,
			reasoning
		};
	}

	/**
	 * Decide whether and how to attack
	 */
	private async decideAttack(context: DecisionContext): Promise<Decision> {
		const { gameState, analysis, memories } = context;
		const reasoning: string[] = [];

		// Check if we should attack at all
		const shouldAttackAtAll = this.personality.traits.aggression > 0.3;
		if (!shouldAttackAtAll) {
			reasoning.push('Personality prefers not to attack');
			return {
				action: { type: 'end_turn' } as EndTurnAction,
				confidence: 0.7,
				reasoning
			};
		}

		// Find best attack opportunity
		let bestAttack: {
			from: TerritoryId;
			to: TerritoryId;
			confidence: number;
			reason: string;
		} | null = null;

		for (const myTerritory of analysis.myTerritories) {
			if (myTerritory.troops < 2) continue;

			// Check attack targets from this territory
			for (const target of analysis.attackTargets) {
				const targetTerritory = [...gameState.territories.values()]
					.find(t => t.territoryId === target);

				if (!targetTerritory) continue;
				if (targetTerritory.owner === gameState.myPlayerId) continue;

				// Evaluate this attack
				const fromState = gameState.territories.get(myTerritory.territoryId);
				if (!fromState) continue;

				const evaluation = this.analyzer.evaluateAttack(fromState, targetTerritory, analysis);

				// Apply personality modifiers
				let adjustedConfidence = evaluation.confidence;

				// Check grudges
				if (targetTerritory.owner) {
					const grudge = this.personality.getGrudgeLevel(targetTerritory.owner);
					if (grudge > 0.3) {
						adjustedConfidence += grudge * 0.2;
						reasoning.push(`Grudge against ${targetTerritory.owner} increases priority`);
					}
				}

				// Check RAG memories
				if (memories && targetTerritory.owner) {
					const trustScore = memories.trustScore || 0;
					if (trustScore < -0.3) {
						adjustedConfidence += 0.1;
						reasoning.push(`Past negative history with ${targetTerritory.owner}`);
					}
				}

				// Apply risk tolerance
				if (this.personality.evaluateRisk(
					adjustedConfidence,
					targetTerritory.city ? 1.5 : 1,
					myTerritory.troops - 1
				)) {
					if (!bestAttack || adjustedConfidence > bestAttack.confidence) {
						bestAttack = {
							from: myTerritory.territoryId,
							to: target,
							confidence: adjustedConfidence,
							reason: evaluation.reason
						};
					}
				}
			}
		}

		if (!bestAttack || bestAttack.confidence < 0.4) {
			reasoning.push('No good attack opportunities found');
			return {
				action: { type: 'end_turn' } as EndTurnAction,
				confidence: 0.6,
				reasoning
			};
		}

		reasoning.push(`Attacking ${bestAttack.to} from ${bestAttack.from}`);
		reasoning.push(bestAttack.reason);

		// Determine dice count
		const attackingTerritory = gameState.territories.get(bestAttack.from);
		const maxDice = Math.min(3, (attackingTerritory?.troops || 2) - 1);
		const diceCount = Math.max(1, maxDice) as 1 | 2 | 3;

		const action: AttackAction = {
			type: 'attack',
			from: bestAttack.from,
			to: bestAttack.to,
			diceCount
		};

		return {
			action,
			confidence: bestAttack.confidence,
			reasoning
		};
	}

	/**
	 * Decide troop maneuver
	 */
	private decideManeuver(context: DecisionContext): Decision {
		const { analysis } = context;
		const reasoning: string[] = [];

		// For now, skip maneuver phase
		// A more sophisticated AI would reposition troops strategically
		reasoning.push('Skipping maneuver phase');

		// Could implement: move troops from safe interior to borders
		if (analysis.fortifyPriority.length > 0) {
			reasoning.push(`Fortify priorities: ${analysis.fortifyPriority.slice(0, 3).join(', ')}`);
		}

		return {
			action: { type: 'end_turn' } as EndTurnAction,
			confidence: 0.7,
			reasoning
		};
	}

	/**
	 * End turn decision (fallback)
	 */
	private decideEndTurn(_context: DecisionContext): Decision {
		return {
			action: { type: 'end_turn' } as EndTurnAction,
			confidence: 1,
			reasoning: ['Ending turn']
		};
	}

	/**
	 * Update personality mood based on game state
	 */
	private updateMood(state: ObservedGameState, analysis: GameAnalysis): void {
		const isWinning = analysis.myPosition.position === 'leading';
		const justLostTerritory = false; // Would need to track this
		const wasAttacked = state.combat?.defenderId === state.myPlayerId;

		const attackerPlayerId = wasAttacked && state.combat?.attackerId ? state.combat.attackerId : undefined;
		this.personality.updateMood({
			isWinning,
			justLostTerritory,
			wasAttacked,
			...(attackerPlayerId ? { attackerPlayerId } : {})
		});
	}

	/**
	 * Record a game event for personality tracking
	 */
	recordEvent(event: {
		type: 'attacked' | 'helped' | 'betrayed';
		byPlayerId: PlayerId;
	}): void {
		switch (event.type) {
			case 'attacked':
			case 'betrayed':
				this.personality.recordGrievance(event.byPlayerId, event.type === 'betrayed' ? 0.8 : 0.3);
				break;
			case 'helped':
				this.personality.recordPositiveInteraction(event.byPlayerId, 0.5);
				break;
		}
	}

	/**
	 * Get personality description
	 */
	describePersonality(): string {
		return this.personality.describe();
	}

	/**
	 * Debug logging
	 */
	log(...args: unknown[]): void {
		if (this.config.debug) {
			console.log('[DecisionEngine]', ...args);
		}
	}
}
