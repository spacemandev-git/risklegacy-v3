/**
 * Risk Legacy AI Client
 *
 * Entry point for the AI client package.
 * Provides a unified AI player that can join and play games.
 */

export { AIClient, type AIClientConfig, type AIClientEvents } from './client.js';
export { GameObserver, type ObservedGameState } from './observer.js';
export type { StateChange } from './observer.js';
export { AIActor, type ActionResult, type RecruitPlacement } from './actor.js';

import { AIClient, type AIClientConfig, type AIClientEvents } from './client.js';
import { GameObserver, type ObservedGameState } from './observer.js';
import { AIActor } from './actor.js';
import type {
	PlayerView,
	GameAction,
	RecruitAction,
	AttackAction,
	EndTurnAction
} from '@risklegacy/shared';

export interface AIPlayerConfig extends AIClientConfig {
	/** Name for this AI player */
	name?: string;
	/** Think time before each action (ms) */
	thinkTime?: number;
	/** Enable verbose logging */
	verbose?: boolean;
}

export interface AIPlayerEvents extends AIClientEvents {
	onThinking?: (state: ObservedGameState) => void;
	onDecision?: (action: GameAction) => void;
}

/**
 * AI Player - High-level abstraction combining client, observer, and actor
 */
export class AIPlayer {
	readonly name: string;
	readonly client: AIClient;
	readonly observer: GameObserver;
	readonly actor: AIActor;

	private config: AIPlayerConfig;
	private events: AIPlayerEvents;
	private decisionHandler: ((state: ObservedGameState) => Promise<GameAction | null>) | null = null;

	constructor(config: AIPlayerConfig, events: AIPlayerEvents = {}) {
		this.name = config.name || `AI-${Date.now()}`;
		this.config = {
			...config,
			thinkTime: config.thinkTime ?? 1000,
			verbose: config.verbose ?? false
		};
		this.events = events;

		// Create components
		this.client = new AIClient(config, {
			...events,
			onGameState: (view, isSpectator) => {
				if (!isSpectator) {
					const changes = this.observer.updateFromPlayerView(view as PlayerView);
					if (this.config.verbose && changes.length > 0) {
						this.log('State changes:', changes.map(c => c.description));
					}
				}
				events.onGameState?.(view, isSpectator);
			},
			onTurnStart: async (playerId, turnNumber) => {
				events.onTurnStart?.(playerId, turnNumber);

				// If it's our turn, make a decision
				if (playerId === this.client.playerId) {
					await this.onMyTurn();
				}
			},
			onActionResult: (success, error) => {
				this.actor.handleActionResult(success, error);
				events.onActionResult?.(success, error);
			}
		});

		this.observer = new GameObserver(null);
		this.actor = new AIActor(this.client);
	}

	/**
	 * Connect to the server
	 */
	async connect(): Promise<void> {
		await this.client.connect();
		this.log('Connected');
	}

	/**
	 * Disconnect from the server
	 */
	disconnect(): void {
		this.client.disconnect();
		this.log('Disconnected');
	}

	/**
	 * Join a lobby
	 */
	joinLobby(lobbyId: string): void {
		this.client.joinLobby(lobbyId);
		this.log('Joined lobby:', lobbyId);
	}

	/**
	 * Create a lobby
	 */
	createLobby(name: string, maxPlayers: number = 5): void {
		this.client.createLobby(name, maxPlayers);
		this.log('Created lobby:', name);
	}

	/**
	 * Set ready status
	 */
	setReady(ready: boolean = true): void {
		this.client.setReady(ready);
		this.log('Ready:', ready);
	}

	/**
	 * Join a game
	 */
	joinGame(gameId: string): void {
		this.client.joinGame(gameId);
		this.log('Joined game:', gameId);
	}

	/**
	 * Request current game state
	 */
	requestState(): void {
		this.client.requestState();
	}

	/**
	 * Set the decision handler
	 */
	setDecisionHandler(
		handler: (state: ObservedGameState) => Promise<GameAction | null>
	): void {
		this.decisionHandler = handler;
	}

	/**
	 * Called when it's our turn
	 */
	private async onMyTurn(): Promise<void> {
		const state = this.observer.getState();

		if (!this.decisionHandler) {
			this.log('No decision handler set');
			return;
		}

		// Think time
		if (this.config.thinkTime && this.config.thinkTime > 0) {
			this.events.onThinking?.(state);
			await this.sleep(this.config.thinkTime);
		}

		try {
			// Get decision from handler
			const action = await this.decisionHandler(state);

			if (action) {
				this.events.onDecision?.(action);
				this.log('Executing action:', action.type);
				await this.actor.execute(action);
			}
		} catch (error) {
			this.log('Decision error:', error);
		}
	}

	/**
	 * Get current game state
	 */
	getState(): ObservedGameState {
		return this.observer.getState();
	}

	/**
	 * Check if connected
	 */
	get isConnected(): boolean {
		return this.client.connected;
	}

	/**
	 * Get player ID
	 */
	get playerId(): string | null {
		return this.client.playerId;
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
			console.log(`[${this.name}]`, ...args);
		}
	}
}

/**
 * Create a simple AI player with default behavior
 */
export function createSimpleAI(config: AIPlayerConfig): AIPlayer {
	const player = new AIPlayer(config);

	// Set up a simple decision handler
	player.setDecisionHandler(async (state): Promise<GameAction | null> => {
		// Simple AI logic - just make basic moves
		if (!state.isMyTurn) return null;

		switch (state.turnPhase) {
			case 'recruit': {
				// Place all troops on a border territory
				const borders = player.observer.getBorderTerritories();
				if (borders.length > 0 && state.troopsToPlace > 0) {
					// Find the territory with the fewest troops
					const target = borders.reduce((min, t) =>
						t.troops < min.troops ? t : min
					);
					const action: RecruitAction = {
						type: 'recruit',
						placements: [{ territoryId: target.territoryId, troops: state.troopsToPlace }]
					};
					return action;
				}
				const endAction: EndTurnAction = { type: 'end_turn' };
				return endAction;
			}

			case 'attack': {
				// Find a good attack opportunity
				const myTerritories = player.observer.getMyTerritories();
				for (const territory of myTerritories) {
					if (territory.troops < 3) continue;

					const targets = player.observer.getAttackTargets(territory.territoryId);
					// Find weakest target
					const weakTarget = targets.find(t => t.troops < territory.troops - 1);
					if (weakTarget) {
						const action: AttackAction = {
							type: 'attack',
							from: territory.territoryId,
							to: weakTarget.territoryId,
							diceCount: player.actor.calculateAttackDice(territory.troops)
						};
						return action;
					}
				}
				// No good attacks, end attack phase
				const endAction: EndTurnAction = { type: 'end_turn' };
				return endAction;
			}

			case 'maneuver': {
				// Skip maneuver for simplicity
				const endAction: EndTurnAction = { type: 'end_turn' };
				return endAction;
			}

			default:
				return null;
		}
	});

	return player;
}
