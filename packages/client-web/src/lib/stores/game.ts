/**
 * Game State Store
 *
 * Manages game state using Svelte 5 runes.
 * Syncs state from WebSocket, handles optimistic updates,
 * and state reconciliation on reconnect.
 */

import { ws, onGameState, onTurnChanged, onActionResult, onCombatEvents, onError } from '$lib/ws/index.js';
import type {
	PlayerView,
	SpectatorView,
	TurnPhase,
	GamePhase,
	GameAction,
	CombatState,
	TerritoryState,
	PublicPlayerState,
	PlayerGameState,
	TerritoryId
} from '@risklegacy/shared';

/**
 * Game store state
 */
interface GameStoreState {
	// Current game state
	gameId: string | null;
	phase: GamePhase;
	turnPhase: TurnPhase;
	turnNumber: number;
	currentPlayerId: string | null;

	// Player state
	isSpectator: boolean;
	myPlayerId: string | null;
	myState: PlayerGameState | null;
	otherPlayers: PublicPlayerState[];

	// Board state
	territories: Map<TerritoryId, TerritoryState>;
	troopsToPlace: number;
	starsToWin: number;
	winner: string | null;

	// Combat state
	combat: CombatState | null;
	isCombatActive: boolean;

	// Valid actions for current player
	validActions: GameAction['type'][];

	// UI state
	selectedTerritory: TerritoryId | null;
	targetTerritory: TerritoryId | null;
	isLoading: boolean;
	error: string | null;
	lastActionTime: number | null;

	// Optimistic updates queue
	pendingActions: GameAction[];
}

const INITIAL_STATE: GameStoreState = {
	gameId: null,
	phase: 'setup',
	turnPhase: 'recruit',
	turnNumber: 0,
	currentPlayerId: null,
	isSpectator: false,
	myPlayerId: null,
	myState: null,
	otherPlayers: [],
	territories: new Map(),
	troopsToPlace: 0,
	starsToWin: 4,
	winner: null,
	combat: null,
	isCombatActive: false,
	validActions: [],
	selectedTerritory: null,
	targetTerritory: null,
	isLoading: false,
	error: null,
	lastActionTime: null,
	pendingActions: []
};

/**
 * Create the game state store
 */
function createGameStore() {
	let _state = $state<GameStoreState>({ ...INITIAL_STATE });

	// =========================================================================
	// WebSocket Event Handlers
	// =========================================================================

	// Handle game state updates
	onGameState((data) => {
		if (data.isSpectator) {
			applySpectatorView(data.view as SpectatorView);
		} else {
			applyPlayerView(data.view as PlayerView);
		}
		_state.isLoading = false;
		_state.pendingActions = []; // Clear pending actions on state sync
	});

	// Handle turn changes
	onTurnChanged((data) => {
		_state.currentPlayerId = data.playerId;
		_state.turnNumber = data.turnNumber;
		_state.turnPhase = data.turnPhase as TurnPhase;
		_state.selectedTerritory = null;
		_state.targetTerritory = null;
	});

	// Handle action results
	onActionResult((data) => {
		if (!data.success) {
			_state.error = data.error || 'Action failed';
			// Revert optimistic update by requesting fresh state
			ws.send('REQUEST_STATE', {});
		}
		_state.isLoading = false;
	});

	// Handle combat events
	onCombatEvents({
		onStarted: (data) => {
			_state.combat = {
				attackingFrom: data.attackingFrom,
				defending: data.defending,
				attackerId: data.attackerId,
				defenderId: data.defenderId,
				attackerTroops: data.attackerTroops,
				defenderTroops: data.defenderTroops,
				rounds: [],
				isActive: true
			};
			_state.isCombatActive = true;
		},
		onDiceRolled: (round) => {
			if (_state.combat) {
				_state.combat = {
					..._state.combat,
					rounds: [..._state.combat.rounds, round],
					attackerTroops: _state.combat.attackerTroops - round.attackerCasualties,
					defenderTroops: _state.combat.defenderTroops - round.defenderCasualties
				};
			}
		},
		onEnded: (result) => {
			if (_state.combat) {
				_state.combat = {
					..._state.combat,
					isActive: false,
					result: {
						...result,
						defenderEliminated: result.defenderLosses >= (_state.combat.defenderTroops || 0)
					}
				};
			}
			// Keep combat modal open briefly to show result
			setTimeout(() => {
				_state.isCombatActive = false;
				_state.combat = null;
			}, 2000);
		},
		onTerritoryCaptured: (data) => {
			// Update territory state
			const territory = _state.territories.get(data.territoryId);
			if (territory) {
				_state.territories.set(data.territoryId, {
					...territory,
					owner: data.toPlayerId
				});
			}
		}
	});

	// Handle errors
	onError((error) => {
		_state.error = error.message;
		_state.isLoading = false;
	});

	// =========================================================================
	// State Application
	// =========================================================================

	function applyPlayerView(view: PlayerView) {
		const gs = view.gameState;

		_state.gameId = gs.id;
		_state.phase = gs.phase;
		_state.turnPhase = gs.turnPhase;
		_state.turnNumber = gs.turnNumber;
		_state.currentPlayerId = gs.currentPlayerId;
		_state.troopsToPlace = gs.troopsToPlace;
		_state.starsToWin = gs.starsToWin;
		_state.winner = gs.winner;
		_state.combat = gs.combat;
		_state.isCombatActive = gs.combat?.isActive ?? false;

		// Player-specific state
		_state.isSpectator = false;
		_state.myPlayerId = view.myState.playerId;
		_state.myState = view.myState;
		_state.otherPlayers = [...view.otherPlayers];
		_state.validActions = [...view.validActions];

		// Convert territories
		if (gs.territories instanceof Map) {
			_state.territories = new Map(gs.territories);
		} else {
			// Handle case where it might be a plain object from JSON
			_state.territories = new Map(Object.entries(gs.territories as unknown as Record<string, TerritoryState>));
		}
	}

	function applySpectatorView(view: SpectatorView) {
		const gs = view.gameState;

		_state.gameId = gs.id;
		_state.phase = gs.phase;
		_state.turnPhase = gs.turnPhase;
		_state.turnNumber = gs.turnNumber;
		_state.currentPlayerId = gs.currentPlayerId;
		_state.troopsToPlace = gs.troopsToPlace;
		_state.starsToWin = gs.starsToWin;
		_state.winner = gs.winner;
		_state.combat = gs.combat;
		_state.isCombatActive = gs.combat?.isActive ?? false;

		// Spectator state
		_state.isSpectator = true;
		_state.myPlayerId = null;
		_state.myState = null;
		_state.otherPlayers = [...view.players];
		_state.validActions = [];

		// Convert territories
		if (gs.territories instanceof Map) {
			_state.territories = new Map(gs.territories);
		} else {
			_state.territories = new Map(Object.entries(gs.territories as unknown as Record<string, TerritoryState>));
		}
	}

	// =========================================================================
	// Actions
	// =========================================================================

	/**
	 * Join a game
	 */
	function joinGame(gameId: string) {
		_state.gameId = gameId;
		_state.isLoading = true;
		ws.send('REQUEST_STATE', {});
	}

	/**
	 * Leave the current game
	 */
	function leaveGame() {
		Object.assign(_state, { ...INITIAL_STATE });
	}

	/**
	 * Send a game action
	 */
	function sendAction(action: GameAction) {
		_state.isLoading = true;
		_state.lastActionTime = Date.now();
		_state.pendingActions.push(action);

		// Apply optimistic update
		applyOptimisticUpdate(action);

		ws.send('GAME_ACTION', { action });
	}

	/**
	 * Apply optimistic update for an action
	 */
	function applyOptimisticUpdate(action: GameAction) {
		switch (action.type) {
			case 'recruit':
				// Optimistically place troops
				for (const placement of action.placements) {
					const territory = _state.territories.get(placement.territoryId);
					if (territory) {
						_state.territories.set(placement.territoryId, {
							...territory,
							troops: territory.troops + placement.troops
						});
					}
				}
				_state.troopsToPlace -= action.placements.reduce((sum, p) => sum + p.troops, 0);
				break;

			case 'attack':
				// Don't optimistically update attack - wait for server
				_state.selectedTerritory = action.from;
				_state.targetTerritory = action.to;
				break;

			case 'maneuver':
				// Optimistically move troops
				const fromTerritory = _state.territories.get(action.from);
				const toTerritory = _state.territories.get(action.to);
				if (fromTerritory && toTerritory) {
					_state.territories.set(action.from, {
						...fromTerritory,
						troops: fromTerritory.troops - action.troops
					});
					_state.territories.set(action.to, {
						...toTerritory,
						troops: toTerritory.troops + action.troops
					});
				}
				break;

			case 'end_turn':
				// Clear selection
				_state.selectedTerritory = null;
				_state.targetTerritory = null;
				break;
		}
	}

	/**
	 * Select a territory
	 */
	function selectTerritory(territoryId: TerritoryId | null) {
		if (!territoryId) {
			_state.selectedTerritory = null;
			_state.targetTerritory = null;
			return;
		}

		// If we already have a selected territory, this might be a target
		if (_state.selectedTerritory && _state.selectedTerritory !== territoryId) {
			_state.targetTerritory = territoryId;
		} else {
			_state.selectedTerritory = territoryId;
			_state.targetTerritory = null;
		}
	}

	/**
	 * Clear selection
	 */
	function clearSelection() {
		_state.selectedTerritory = null;
		_state.targetTerritory = null;
	}

	/**
	 * Clear error
	 */
	function clearError() {
		_state.error = null;
	}

	/**
	 * Request fresh state from server
	 */
	function refreshState() {
		_state.isLoading = true;
		ws.send('REQUEST_STATE', {});
	}

	// =========================================================================
	// Derived State
	// =========================================================================

	return {
		// State getters
		get state() {
			return _state;
		},
		get gameId() {
			return _state.gameId;
		},
		get phase() {
			return _state.phase;
		},
		get turnPhase() {
			return _state.turnPhase;
		},
		get turnNumber() {
			return _state.turnNumber;
		},
		get currentPlayerId() {
			return _state.currentPlayerId;
		},
		get isSpectator() {
			return _state.isSpectator;
		},
		get myPlayerId() {
			return _state.myPlayerId;
		},
		get myState() {
			return _state.myState;
		},
		get otherPlayers() {
			return _state.otherPlayers;
		},
		get territories() {
			return _state.territories;
		},
		get troopsToPlace() {
			return _state.troopsToPlace;
		},
		get combat() {
			return _state.combat;
		},
		get isCombatActive() {
			return _state.isCombatActive;
		},
		get validActions() {
			return _state.validActions;
		},
		get selectedTerritory() {
			return _state.selectedTerritory;
		},
		get targetTerritory() {
			return _state.targetTerritory;
		},
		get isLoading() {
			return _state.isLoading;
		},
		get error() {
			return _state.error;
		},
		get winner() {
			return _state.winner;
		},
		get starsToWin() {
			return _state.starsToWin;
		},

		// Derived state
		get isMyTurn() {
			return !_state.isSpectator && _state.currentPlayerId === _state.myPlayerId;
		},
		get allPlayers() {
			if (_state.isSpectator) {
				return _state.otherPlayers;
			}
			const me: PublicPlayerState | null = _state.myState
				? {
						playerId: _state.myState.playerId,
						username: '', // Would come from auth
						faction: _state.myState.faction,
						color: _state.myState.color,
						cardCount: _state.myState.cards?.length || 0,
						missionCount: _state.myState.missions?.length || 0,
						missiles: _state.myState.missiles,
						stars: _state.myState.stars,
						isEliminated: _state.myState.isEliminated,
						turnOrder: 0
					}
				: null;
			return me ? [me, ..._state.otherPlayers] : _state.otherPlayers;
		},

		// Actions
		joinGame,
		leaveGame,
		sendAction,
		selectTerritory,
		clearSelection,
		clearError,
		refreshState
	};
}

// Export singleton store
export const game = createGameStore();

/**
 * Hook for using game state in components
 */
export function useGame() {
	return game;
}
