/**
 * AI Harness Runner
 *
 * Runs simulated games with multiple AI players
 * for testing and performance analysis.
 */

import { AIPlayer, type AIPlayerConfig } from '../index.js';
import { DecisionEngine, type DecisionEngineConfig } from '../ai/decision.js';
import { type PersonalityType, createRandomPersonality } from '../ai/personality.js';
import { RAGDatabase } from '../rag/database.js';
import { RAGQueryInterface } from '../rag/query.js';
import type { GameAction } from '@risklegacy/shared';
import type { ObservedGameState } from '../observer.js';

export interface SimulationConfig {
	/** Number of AI players */
	playerCount: number;
	/** Base server URL */
	serverUrl: string;
	/** Personality types for each player (or 'random') */
	personalities?: (PersonalityType | 'random')[];
	/** Maximum turns before ending simulation */
	maxTurns?: number;
	/** Think time per move (ms) */
	thinkTime?: number;
	/** Enable RAG memories */
	useRAG?: boolean;
	/** Enable verbose logging */
	verbose?: boolean;
}

export interface SimulationResult {
	winnerId: string | null;
	totalTurns: number;
	duration: number;
	playerStats: PlayerStats[];
	actionLog: ActionLogEntry[];
}

export interface PlayerStats {
	playerId: string;
	username: string;
	personality: PersonalityType;
	finalTerritories: number;
	finalTroops: number;
	peakTerritories: number;
	totalAttacks: number;
	successfulAttacks: number;
	territoriesCaptured: number;
	territoriesLost: number;
}

export interface ActionLogEntry {
	turn: number;
	playerId: string;
	action: GameAction;
	result: 'success' | 'failure';
	reasoning?: string[];
}

export class SimulationRunner {
	private config: Required<SimulationConfig>;
	private players: Map<string, AIPlayer> = new Map();
	private engines: Map<string, DecisionEngine> = new Map();
	private ragDb: RAGDatabase | null = null;
	private actionLog: ActionLogEntry[] = [];
	private playerStats: Map<string, PlayerStats> = new Map();
	private startTime: number = 0;
	private currentTurn: number = 0;

	constructor(config: SimulationConfig) {
		this.config = {
			playerCount: config.playerCount,
			serverUrl: config.serverUrl,
			personalities: config.personalities || [],
			maxTurns: config.maxTurns ?? 200,
			thinkTime: config.thinkTime ?? 100,
			useRAG: config.useRAG ?? false,
			verbose: config.verbose ?? false
		};
	}

	/**
	 * Initialize the simulation
	 */
	async initialize(): Promise<void> {
		this.log('Initializing simulation...');

		// Initialize RAG if enabled
		if (this.config.useRAG) {
			try {
				this.ragDb = new RAGDatabase({ collectionName: 'simulation_memories' });
				await this.ragDb.initialize();
				this.log('RAG database initialized');
			} catch (error) {
				this.log('Warning: RAG database not available', error);
				this.ragDb = null;
			}
		}

		// Create AI players
		for (let i = 0; i < this.config.playerCount; i++) {
			const username = `AI-${i + 1}`;
			const personalitySetting = this.config.personalities[i] || 'random';
			const personalityType: PersonalityType = personalitySetting === 'random'
				? createRandomPersonality().type
				: personalitySetting;

			// Create player config
			const playerConfig: AIPlayerConfig = {
				serverUrl: this.config.serverUrl,
				username,
				password: `ai-password-${i}`,
				thinkTime: this.config.thinkTime,
				verbose: this.config.verbose
			};

			// Create AI player
			const player = new AIPlayer(playerConfig);

			// Create decision engine
			const ragQuery = this.ragDb ? new RAGQueryInterface(this.ragDb) : null;
			const engineConfig: DecisionEngineConfig = {
				personalityType,
				thinkTimeMs: this.config.thinkTime,
				useRAG: this.config.useRAG,
				debug: this.config.verbose
			};
			const engine = new DecisionEngine(ragQuery, engineConfig);

			// Set up decision handler
			player.setDecisionHandler(async (state) => {
				return this.makeDecision(username, state, engine);
			});

			this.players.set(username, player);
			this.engines.set(username, engine);

			// Initialize stats
			this.playerStats.set(username, {
				playerId: username,
				username,
				personality: personalityType,
				finalTerritories: 0,
				finalTroops: 0,
				peakTerritories: 0,
				totalAttacks: 0,
				successfulAttacks: 0,
				territoriesCaptured: 0,
				territoriesLost: 0
			});

			this.log(`Created player: ${username} (${personalityType})`);
		}
	}

	/**
	 * Run the simulation
	 */
	async run(): Promise<SimulationResult> {
		this.startTime = Date.now();
		this.log('Starting simulation...');

		try {
			// Connect all players
			await this.connectPlayers();

			// Create and join lobby
			await this.setupLobby();

			// Wait for game to complete or max turns
			const result = await this.waitForGameEnd();

			return result;
		} finally {
			// Disconnect all players
			await this.disconnectPlayers();
		}
	}

	/**
	 * Connect all players to the server
	 */
	private async connectPlayers(): Promise<void> {
		this.log('Connecting players...');

		const connectPromises: Promise<void>[] = [];
		for (const player of this.players.values()) {
			connectPromises.push(player.connect());
		}

		await Promise.all(connectPromises);
		this.log('All players connected');
	}

	/**
	 * Disconnect all players
	 */
	private async disconnectPlayers(): Promise<void> {
		for (const player of this.players.values()) {
			player.disconnect();
		}
		this.log('All players disconnected');
	}

	/**
	 * Set up lobby and start game
	 */
	private async setupLobby(): Promise<void> {
		this.log('Setting up lobby...');

		// First player creates lobby
		const firstPlayer = [...this.players.values()][0];
		if (firstPlayer) {
			firstPlayer.createLobby('AI Simulation', this.config.playerCount);
			await this.sleep(1000);
		}

		// Other players join
		// Note: In a real implementation, we'd need to get the lobby ID
		// For now, this is a placeholder

		// All players set ready
		for (const player of this.players.values()) {
			player.setReady(true);
		}

		this.log('Lobby ready, waiting for game start');
	}

	/**
	 * Wait for the game to end
	 */
	private async waitForGameEnd(): Promise<SimulationResult> {
		// Poll for game state
		while (this.currentTurn < this.config.maxTurns) {
			// Check if any player has won
			for (const player of this.players.values()) {
				const state = player.getState();
				if (state.isGameOver || state.winner) {
					return this.buildResult(state.winner);
				}
			}

			// Update turn counter
			const anyState = [...this.players.values()][0]?.getState();
			if (anyState) {
				this.currentTurn = anyState.turnNumber;
				this.updateStats(anyState);
			}

			await this.sleep(1000);
		}

		// Max turns reached
		this.log('Max turns reached, ending simulation');
		return this.buildResult(null);
	}

	/**
	 * Make a decision for a player
	 */
	private async makeDecision(
		playerId: string,
		state: ObservedGameState,
		engine: DecisionEngine
	): Promise<GameAction | null> {
		const decision = await engine.decide(state);

		if (decision) {
			// Log the action
			this.actionLog.push({
				turn: state.turnNumber,
				playerId,
				action: decision.action,
				result: 'success', // We'll update this later
				reasoning: decision.reasoning
			});

			// Update stats
			this.updateActionStats(playerId, decision.action);

			if (this.config.verbose) {
				this.log(`[${playerId}] ${decision.action.type}: ${decision.reasoning.join(', ')}`);
			}
		}

		return decision?.action || null;
	}

	/**
	 * Update player statistics
	 */
	private updateStats(state: ObservedGameState): void {
		for (const [playerId, stats] of this.playerStats) {
			const territories = [...state.territories.values()]
				.filter(t => t.owner === playerId);

			stats.finalTerritories = territories.length;
			stats.finalTroops = territories.reduce((sum, t) => sum + t.troops, 0);
			stats.peakTerritories = Math.max(stats.peakTerritories, territories.length);
		}
	}

	/**
	 * Update stats based on action
	 */
	private updateActionStats(playerId: string, action: GameAction): void {
		const stats = this.playerStats.get(playerId);
		if (!stats) return;

		if (action.type === 'attack') {
			stats.totalAttacks++;
		}
	}

	/**
	 * Build simulation result
	 */
	private buildResult(winnerId: string | null): SimulationResult {
		const duration = Date.now() - this.startTime;

		return {
			winnerId,
			totalTurns: this.currentTurn,
			duration,
			playerStats: [...this.playerStats.values()],
			actionLog: this.actionLog
		};
	}

	/**
	 * Sleep helper
	 */
	private sleep(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms));
	}

	/**
	 * Logging helper
	 */
	private log(...args: unknown[]): void {
		if (this.config.verbose) {
			console.log('[SimulationRunner]', ...args);
		}
	}
}

/**
 * Run a quick simulation
 */
export async function runSimulation(config: SimulationConfig): Promise<SimulationResult> {
	const runner = new SimulationRunner(config);
	await runner.initialize();
	return runner.run();
}
