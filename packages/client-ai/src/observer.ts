/**
 * Game State Observer
 *
 * Tracks and analyzes game state changes.
 * Provides reactive updates for the AI decision engine.
 */

import type {
	PlayerView,
	TerritoryState,
	PublicPlayerState,
	PlayerGameState,
	TurnPhase,
	GamePhase,
	CombatState,
	TerritoryId
} from '@risklegacy/shared';

export interface ObservedGameState {
	// Game identity
	gameId: string | null;
	phase: GamePhase;
	turnPhase: TurnPhase;
	turnNumber: number;

	// Current turn
	currentPlayerId: string | null;
	isMyTurn: boolean;

	// Player state
	myPlayerId: string | null;
	myState: PlayerGameState | null;
	players: PublicPlayerState[];

	// Board state
	territories: Map<TerritoryId, TerritoryState>;

	// Resources
	troopsToPlace: number;
	starsToWin: number;

	// Combat
	combat: CombatState | null;
	isInCombat: boolean;

	// Game status
	winner: string | null;
	isGameOver: boolean;

	// Valid actions
	validActions: string[];

	// Derived metrics
	myTerritoryCount: number;
	myTroopCount: number;
	threatLevel: Map<string, number>; // playerId -> threat score
}

export type StateChangeHandler = (
	newState: ObservedGameState,
	changes: StateChange[]
) => void;

export interface StateChange {
	type: 'territory' | 'troops' | 'player' | 'phase' | 'combat' | 'turn' | 'game';
	description: string;
	data?: unknown;
}

export class GameObserver {
	private state: ObservedGameState;
	private handlers: StateChangeHandler[] = [];
	/** Previous state for diffing (used for future state comparison) */
	public previousState: ObservedGameState | null = null;

	constructor(myPlayerId: string | null = null) {
		this.state = this.createInitialState(myPlayerId);
	}

	/**
	 * Create initial state
	 */
	private createInitialState(myPlayerId: string | null): ObservedGameState {
		return {
			gameId: null,
			phase: 'setup',
			turnPhase: 'recruit',
			turnNumber: 0,
			currentPlayerId: null,
			isMyTurn: false,
			myPlayerId,
			myState: null,
			players: [],
			territories: new Map(),
			troopsToPlace: 0,
			starsToWin: 4,
			combat: null,
			isInCombat: false,
			winner: null,
			isGameOver: false,
			validActions: [],
			myTerritoryCount: 0,
			myTroopCount: 0,
			threatLevel: new Map()
		};
	}

	/**
	 * Update state from player view
	 */
	updateFromPlayerView(view: PlayerView): StateChange[] {
		this.previousState = { ...this.state, territories: new Map(this.state.territories) };

		const gs = view.gameState;
		const changes: StateChange[] = [];

		// Update game state
		if (this.state.gameId !== gs.id) {
			changes.push({ type: 'game', description: `Joined game ${gs.id}` });
		}
		this.state.gameId = gs.id;

		// Phase changes
		if (this.state.phase !== gs.phase) {
			changes.push({ type: 'phase', description: `Game phase: ${gs.phase}` });
		}
		this.state.phase = gs.phase;

		if (this.state.turnPhase !== gs.turnPhase) {
			changes.push({ type: 'phase', description: `Turn phase: ${gs.turnPhase}` });
		}
		this.state.turnPhase = gs.turnPhase;

		// Turn changes
		if (this.state.turnNumber !== gs.turnNumber) {
			changes.push({ type: 'turn', description: `Turn ${gs.turnNumber}` });
		}
		this.state.turnNumber = gs.turnNumber;

		if (this.state.currentPlayerId !== gs.currentPlayerId) {
			changes.push({
				type: 'turn',
				description: `${gs.currentPlayerId}'s turn`,
				data: { playerId: gs.currentPlayerId }
			});
		}
		this.state.currentPlayerId = gs.currentPlayerId;

		// Player state
		this.state.myPlayerId = view.myState.playerId;
		this.state.myState = view.myState;
		this.state.players = [...view.otherPlayers];
		this.state.isMyTurn = gs.currentPlayerId === view.myState.playerId;

		// Resources
		this.state.troopsToPlace = gs.troopsToPlace;
		this.state.starsToWin = gs.starsToWin;

		// Valid actions
		this.state.validActions = [...view.validActions];

		// Territories - cast ReadonlyMap to Map for internal use
		this.updateTerritories(
			gs.territories as unknown as Map<TerritoryId, TerritoryState>,
			changes
		);

		// Combat
		if (gs.combat?.isActive && !this.state.isInCombat) {
			changes.push({
				type: 'combat',
				description: `Combat started: ${gs.combat.attackingFrom} → ${gs.combat.defending}`,
				data: gs.combat
			});
		}
		this.state.combat = gs.combat;
		this.state.isInCombat = gs.combat?.isActive ?? false;

		// Winner
		if (gs.winner && !this.state.winner) {
			changes.push({
				type: 'game',
				description: `Game won by ${gs.winner}`,
				data: { winnerId: gs.winner }
			});
		}
		this.state.winner = gs.winner;
		this.state.isGameOver = gs.winner !== null;

		// Calculate derived metrics
		this.calculateMetrics();

		// Notify handlers
		if (changes.length > 0) {
			this.notifyHandlers(changes);
		}

		return changes;
	}

	/**
	 * Update territories and detect changes
	 */
	private updateTerritories(
		territories: Map<TerritoryId, TerritoryState> | Record<string, TerritoryState>,
		changes: StateChange[]
	): void {
		const newTerritories = territories instanceof Map
			? territories
			: new Map(Object.entries(territories));

		for (const [id, newState] of newTerritories) {
			const oldState = this.state.territories.get(id);

			if (!oldState) {
				// New territory
				this.state.territories.set(id, newState);
				continue;
			}

			// Check for ownership change
			if (oldState.owner !== newState.owner) {
				changes.push({
					type: 'territory',
					description: `${id} captured by ${newState.owner}`,
					data: { territoryId: id, from: oldState.owner, to: newState.owner }
				});
			}

			// Check for troop changes
			if (oldState.troops !== newState.troops) {
				const diff = newState.troops - oldState.troops;
				changes.push({
					type: 'troops',
					description: `${id}: ${diff > 0 ? '+' : ''}${diff} troops`,
					data: { territoryId: id, from: oldState.troops, to: newState.troops }
				});
			}

			this.state.territories.set(id, newState);
		}
	}

	/**
	 * Calculate derived metrics
	 */
	private calculateMetrics(): void {
		// Count my territories and troops
		let myTerritories = 0;
		let myTroops = 0;
		const playerTerritories = new Map<string, number>();
		const playerTroops = new Map<string, number>();

		for (const [_, territory] of this.state.territories) {
			const owner = territory.owner;
			if (!owner) continue;

			playerTerritories.set(owner, (playerTerritories.get(owner) || 0) + 1);
			playerTroops.set(owner, (playerTroops.get(owner) || 0) + territory.troops);

			if (owner === this.state.myPlayerId) {
				myTerritories++;
				myTroops += territory.troops;
			}
		}

		this.state.myTerritoryCount = myTerritories;
		this.state.myTroopCount = myTroops;

		// Calculate threat levels (simple: more territories + troops = more threat)
		this.state.threatLevel.clear();
		for (const player of this.state.players) {
			if (player.playerId === this.state.myPlayerId) continue;

			const territories = playerTerritories.get(player.playerId) || 0;
			const troops = playerTroops.get(player.playerId) || 0;
			const stars = player.stars || 0;

			// Threat = territories * 10 + troops + stars * 20
			const threat = territories * 10 + troops + stars * 20;
			this.state.threatLevel.set(player.playerId, threat);
		}
	}

	/**
	 * Register a state change handler
	 */
	onStateChange(handler: StateChangeHandler): () => void {
		this.handlers.push(handler);
		return () => {
			const index = this.handlers.indexOf(handler);
			if (index >= 0) {
				this.handlers.splice(index, 1);
			}
		};
	}

	/**
	 * Notify all handlers of changes
	 */
	private notifyHandlers(changes: StateChange[]): void {
		for (const handler of this.handlers) {
			try {
				handler(this.state, changes);
			} catch (error) {
				console.error('State change handler error:', error);
			}
		}
	}

	/**
	 * Get current state
	 */
	getState(): Readonly<ObservedGameState> {
		return this.state;
	}

	/**
	 * Get territories I own
	 */
	getMyTerritories(): TerritoryState[] {
		const result: TerritoryState[] = [];
		for (const [_, territory] of this.state.territories) {
			if (territory.owner === this.state.myPlayerId) {
				result.push(territory);
			}
		}
		return result;
	}

	/**
	 * Get territories owned by a player
	 */
	getPlayerTerritories(playerId: string): TerritoryState[] {
		const result: TerritoryState[] = [];
		for (const [_, territory] of this.state.territories) {
			if (territory.owner === playerId) {
				result.push(territory);
			}
		}
		return result;
	}

	/**
	 * Get adjacent territories
	 * Note: Adjacency information must be provided from board topology
	 */
	getAdjacentTerritories(_territoryId: TerritoryId): TerritoryState[] {
		// TODO: Load adjacency from board topology
		// For now, return empty - actual implementation needs board data
		return [];
	}

	/**
	 * Get border territories (my territories adjacent to enemies)
	 * Note: Requires adjacency information from board topology
	 */
	getBorderTerritories(): TerritoryState[] {
		// TODO: Implement with board topology
		// For now, return all territories as potential borders
		return this.getMyTerritories();
	}

	/**
	 * Get attack targets from a territory
	 * Note: Requires adjacency information from board topology
	 */
	getAttackTargets(fromTerritoryId: TerritoryId): TerritoryState[] {
		const from = this.state.territories.get(fromTerritoryId);
		if (!from || from.owner !== this.state.myPlayerId || from.troops < 2) {
			return [];
		}

		// TODO: Implement with board topology adjacency
		// For now, return empty - actual implementation needs board data
		return [];
	}

	/**
	 * Reset state
	 */
	reset(): void {
		this.state = this.createInitialState(this.state.myPlayerId);
		this.previousState = null;
	}
}
