/**
 * AI Performance Metrics
 *
 * Analyzes simulation results and tracks AI performance.
 */

import type { SimulationResult, PlayerStats } from './runner.js';
import type { PersonalityType } from '../ai/personality.js';

export interface PerformanceMetrics {
	// Win rates
	totalGames: number;
	winRate: number;
	winsCount: number;

	// Action efficiency
	averageActionsPerGame: number;
	attackSuccessRate: number;
	averageTurnsTaken: number;

	// Territory control
	averagePeakTerritories: number;
	averageFinalTerritories: number;
	territoryControlEfficiency: number;

	// Combat performance
	averageAttacksPerGame: number;
	averageTerritoriesCaptured: number;
	averageTerritoriesLost: number;
	netTerritoriesPerGame: number;
}

export interface PersonalityPerformance {
	personality: PersonalityType;
	metrics: PerformanceMetrics;
	sampleSize: number;
}

export interface MatchupAnalysis {
	personality1: PersonalityType;
	personality2: PersonalityType;
	personality1WinRate: number;
	personality2WinRate: number;
	sampleSize: number;
}

export class MetricsCollector {
	private results: SimulationResult[] = [];
	private playerMetrics: Map<string, PerformanceMetrics> = new Map();
	private personalityMetrics: Map<PersonalityType, PerformanceMetrics> = new Map();

	/**
	 * Add a simulation result
	 */
	addResult(result: SimulationResult): void {
		this.results.push(result);
		this.updateMetrics(result);
	}

	/**
	 * Update metrics with a new result
	 */
	private updateMetrics(result: SimulationResult): void {
		for (const playerStats of result.playerStats) {
			// Update player-specific metrics
			this.updatePlayerMetrics(playerStats, result);

			// Update personality metrics
			this.updatePersonalityMetrics(playerStats, result);
		}
	}

	/**
	 * Update metrics for a specific player
	 */
	private updatePlayerMetrics(playerStats: PlayerStats, result: SimulationResult): void {
		const existing = this.playerMetrics.get(playerStats.playerId) || this.createEmptyMetrics();

		const won = result.winnerId === playerStats.playerId;
		const playerActions = result.actionLog.filter(a => a.playerId === playerStats.playerId);

		// Update counts
		existing.totalGames++;
		if (won) existing.winsCount++;
		existing.winRate = existing.winsCount / existing.totalGames;

		// Update averages
		const gameCount = existing.totalGames;
		existing.averageActionsPerGame = this.runningAverage(
			existing.averageActionsPerGame,
			playerActions.length,
			gameCount
		);
		existing.averageTurnsTaken = this.runningAverage(
			existing.averageTurnsTaken,
			result.totalTurns,
			gameCount
		);
		existing.averagePeakTerritories = this.runningAverage(
			existing.averagePeakTerritories,
			playerStats.peakTerritories,
			gameCount
		);
		existing.averageFinalTerritories = this.runningAverage(
			existing.averageFinalTerritories,
			playerStats.finalTerritories,
			gameCount
		);
		existing.averageAttacksPerGame = this.runningAverage(
			existing.averageAttacksPerGame,
			playerStats.totalAttacks,
			gameCount
		);
		existing.averageTerritoriesCaptured = this.runningAverage(
			existing.averageTerritoriesCaptured,
			playerStats.territoriesCaptured,
			gameCount
		);
		existing.averageTerritoriesLost = this.runningAverage(
			existing.averageTerritoriesLost,
			playerStats.territoriesLost,
			gameCount
		);

		// Calculate derived metrics
		existing.attackSuccessRate = playerStats.totalAttacks > 0
			? playerStats.successfulAttacks / playerStats.totalAttacks
			: 0;
		existing.netTerritoriesPerGame = existing.averageTerritoriesCaptured - existing.averageTerritoriesLost;
		existing.territoryControlEfficiency = existing.averagePeakTerritories > 0
			? existing.averageFinalTerritories / existing.averagePeakTerritories
			: 0;

		this.playerMetrics.set(playerStats.playerId, existing);
	}

	/**
	 * Update metrics for a personality type
	 */
	private updatePersonalityMetrics(playerStats: PlayerStats, result: SimulationResult): void {
		const personality = playerStats.personality;
		const existing = this.personalityMetrics.get(personality) || this.createEmptyMetrics();

		const won = result.winnerId === playerStats.playerId;
		const playerActions = result.actionLog.filter(a => a.playerId === playerStats.playerId);

		// Same logic as player metrics
		existing.totalGames++;
		if (won) existing.winsCount++;
		existing.winRate = existing.winsCount / existing.totalGames;

		const gameCount = existing.totalGames;
		existing.averageActionsPerGame = this.runningAverage(
			existing.averageActionsPerGame,
			playerActions.length,
			gameCount
		);
		existing.averagePeakTerritories = this.runningAverage(
			existing.averagePeakTerritories,
			playerStats.peakTerritories,
			gameCount
		);
		existing.averageFinalTerritories = this.runningAverage(
			existing.averageFinalTerritories,
			playerStats.finalTerritories,
			gameCount
		);
		existing.averageAttacksPerGame = this.runningAverage(
			existing.averageAttacksPerGame,
			playerStats.totalAttacks,
			gameCount
		);

		this.personalityMetrics.set(personality, existing);
	}

	/**
	 * Get metrics for a player
	 */
	getPlayerMetrics(playerId: string): PerformanceMetrics | undefined {
		return this.playerMetrics.get(playerId);
	}

	/**
	 * Get metrics for a personality type
	 */
	getPersonalityMetrics(personality: PersonalityType): PerformanceMetrics | undefined {
		return this.personalityMetrics.get(personality);
	}

	/**
	 * Get all personality performance data
	 */
	getAllPersonalityPerformance(): PersonalityPerformance[] {
		const results: PersonalityPerformance[] = [];

		for (const [personality, metrics] of this.personalityMetrics) {
			results.push({
				personality,
				metrics,
				sampleSize: metrics.totalGames
			});
		}

		return results.sort((a, b) => b.metrics.winRate - a.metrics.winRate);
	}

	/**
	 * Get matchup analysis between personality types
	 */
	getMatchupAnalysis(): MatchupAnalysis[] {
		const matchups: Map<string, { wins1: number; wins2: number; total: number }> = new Map();

		for (const result of this.results) {
			if (result.playerStats.length !== 2) continue;

			const p1 = result.playerStats[0];
			const p2 = result.playerStats[1];
			if (!p1 || !p2) continue;

			const key = [p1.personality, p2.personality].sort().join('_vs_');
			const existing = matchups.get(key) || { wins1: 0, wins2: 0, total: 0 };

			existing.total++;
			if (result.winnerId === p1.playerId) {
				existing.wins1++;
			} else if (result.winnerId === p2.playerId) {
				existing.wins2++;
			}

			matchups.set(key, existing);
		}

		const analysis: MatchupAnalysis[] = [];
		for (const [key, data] of matchups) {
			const [personality1, personality2] = key.split('_vs_') as [PersonalityType, PersonalityType];

			analysis.push({
				personality1,
				personality2,
				personality1WinRate: data.wins1 / data.total,
				personality2WinRate: data.wins2 / data.total,
				sampleSize: data.total
			});
		}

		return analysis;
	}

	/**
	 * Generate a summary report
	 */
	generateReport(): string {
		const lines: string[] = [];

		lines.push('=== AI Performance Report ===\n');
		lines.push(`Total simulations: ${this.results.length}\n`);

		// Personality rankings
		lines.push('\n--- Personality Rankings ---');
		const rankings = this.getAllPersonalityPerformance();
		for (let i = 0; i < rankings.length; i++) {
			const p = rankings[i];
			if (!p) continue;
			lines.push(`${i + 1}. ${p.personality}: ${(p.metrics.winRate * 100).toFixed(1)}% win rate (${p.sampleSize} games)`);
		}

		// Matchup analysis
		const matchups = this.getMatchupAnalysis();
		if (matchups.length > 0) {
			lines.push('\n--- Matchup Analysis ---');
			for (const m of matchups) {
				lines.push(`${m.personality1} vs ${m.personality2}: ${(m.personality1WinRate * 100).toFixed(1)}% / ${(m.personality2WinRate * 100).toFixed(1)}% (${m.sampleSize} games)`);
			}
		}

		return lines.join('\n');
	}

	/**
	 * Create empty metrics object
	 */
	private createEmptyMetrics(): PerformanceMetrics {
		return {
			totalGames: 0,
			winRate: 0,
			winsCount: 0,
			averageActionsPerGame: 0,
			attackSuccessRate: 0,
			averageTurnsTaken: 0,
			averagePeakTerritories: 0,
			averageFinalTerritories: 0,
			territoryControlEfficiency: 0,
			averageAttacksPerGame: 0,
			averageTerritoriesCaptured: 0,
			averageTerritoriesLost: 0,
			netTerritoriesPerGame: 0
		};
	}

	/**
	 * Calculate running average
	 */
	private runningAverage(current: number, newValue: number, count: number): number {
		return ((current * (count - 1)) + newValue) / count;
	}

	/**
	 * Export results to JSON
	 */
	exportToJSON(): string {
		return JSON.stringify({
			totalSimulations: this.results.length,
			personalityPerformance: this.getAllPersonalityPerformance(),
			matchupAnalysis: this.getMatchupAnalysis(),
			results: this.results
		}, null, 2);
	}
}
