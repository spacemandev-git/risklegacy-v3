/**
 * Game State Machine
 * 
 * Manages game phase transitions and turn flow.
 * 
 * Game Flow:
 * SETUP → FACTION_SELECT → STARTING_POSITION → PLAYING → GAME_OVER → POST_GAME
 * 
 * Turn Flow (during PLAYING):
 * RECRUIT → ATTACK → MANEUVER → END_TURN → (next player) RECRUIT...
 */

import type {
  GamePhase,
  TurnPhase,
  GameState,
  PlayerView,
  SpectatorView,
  PublicPlayerState,
  GameAction,
  TerritoryState,
  ContinentState,
  PlayerGameState,
} from '@risklegacy/shared';

// =============================================================================
// Types
// =============================================================================

export interface MutableGameState {
  id: string;
  campaignId: string;
  phase: GamePhase;
  turnPhase: TurnPhase;
  turnNumber: number;
  currentPlayerId: string;
  players: Map<string, PlayerGameState>;
  turnOrder: string[];
  eliminatedPlayers: string[];
  territories: Map<string, TerritoryState>;
  continents: Map<string, ContinentState>;
  combat: GameState['combat'];
  recruitment: GameState['recruitment'];
  troopsToPlace: number;
  territoryDeckSize: number;
  territoryDiscardSize: number;
  starsToWin: number;
  winner: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastActionAt: Date;
}

export interface PhaseTransition {
  from: GamePhase;
  to: GamePhase;
  condition?: (state: MutableGameState) => boolean;
}

export interface TurnTransition {
  from: TurnPhase;
  to: TurnPhase;
  condition?: (state: MutableGameState) => boolean;
}

// =============================================================================
// Phase Transitions
// =============================================================================

/**
 * Valid game phase transitions
 */
export const PHASE_TRANSITIONS: PhaseTransition[] = [
  { from: 'setup', to: 'faction_select' },
  { from: 'faction_select', to: 'starting_position' },
  { from: 'starting_position', to: 'playing' },
  { from: 'playing', to: 'game_over' },
  { from: 'game_over', to: 'post_game' },
];

/**
 * Valid turn phase transitions (during 'playing' game phase)
 */
export const TURN_TRANSITIONS: TurnTransition[] = [
  { from: 'recruit', to: 'attack' },
  { from: 'attack', to: 'maneuver' },
  { from: 'maneuver', to: 'end_turn' },
  { from: 'end_turn', to: 'recruit' }, // New turn starts
];

/**
 * Check if a game phase transition is valid
 */
export function canTransitionPhase(
  from: GamePhase,
  to: GamePhase
): boolean {
  return PHASE_TRANSITIONS.some(t => t.from === from && t.to === to);
}

/**
 * Check if a turn phase transition is valid
 */
export function canTransitionTurnPhase(
  from: TurnPhase,
  to: TurnPhase
): boolean {
  return TURN_TRANSITIONS.some(t => t.from === from && t.to === to);
}

/**
 * Transition to next game phase
 */
export function transitionPhase(
  state: MutableGameState,
  to: GamePhase
): MutableGameState {
  if (!canTransitionPhase(state.phase, to)) {
    throw new Error(`Invalid phase transition: ${state.phase} → ${to}`);
  }

  state.phase = to;
  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // Phase-specific initialization
  if (to === 'playing') {
    state.turnPhase = 'recruit';
    state.turnNumber = 1;
    state.currentPlayerId = state.turnOrder[0]!;
  }

  return state;
}

/**
 * Transition to next turn phase
 */
export function transitionTurnPhase(
  state: MutableGameState,
  to: TurnPhase
): MutableGameState {
  if (state.phase !== 'playing') {
    throw new Error(`Cannot transition turn phase outside of 'playing' phase`);
  }

  if (!canTransitionTurnPhase(state.turnPhase, to)) {
    throw new Error(`Invalid turn phase transition: ${state.turnPhase} → ${to}`);
  }

  state.turnPhase = to;
  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  return state;
}

// =============================================================================
// Turn Management
// =============================================================================

/**
 * Get the next player in turn order (skipping eliminated players)
 */
export function getNextPlayer(state: MutableGameState): string {
  const currentIndex = state.turnOrder.indexOf(state.currentPlayerId);
  const eliminatedSet = new Set(state.eliminatedPlayers);

  for (let i = 1; i <= state.turnOrder.length; i++) {
    const nextIndex = (currentIndex + i) % state.turnOrder.length;
    const nextPlayerId = state.turnOrder[nextIndex]!;
    
    if (!eliminatedSet.has(nextPlayerId)) {
      return nextPlayerId;
    }
  }

  // Should never happen if game is still valid
  throw new Error('No active players remaining');
}

/**
 * Advance to the next player's turn
 */
export function advanceTurn(state: MutableGameState): MutableGameState {
  const nextPlayer = getNextPlayer(state);
  const isNewRound = state.turnOrder.indexOf(nextPlayer) <= state.turnOrder.indexOf(state.currentPlayerId);

  state.currentPlayerId = nextPlayer;
  state.turnPhase = 'recruit';
  state.troopsToPlace = 0;
  state.recruitment = null;
  
  if (isNewRound) {
    state.turnNumber++;
  }

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  return state;
}

/**
 * Check if it's a specific player's turn
 */
export function isPlayerTurn(state: MutableGameState, playerId: string): boolean {
  return state.currentPlayerId === playerId && state.phase === 'playing';
}

// =============================================================================
// Valid Actions
// =============================================================================

/**
 * Get valid action types for the current game state and player
 */
export function getValidActionTypes(
  state: MutableGameState,
  playerId: string
): GameAction['type'][] {
  const actions: GameAction['type'][] = [];

  // Check if it's this player's turn
  const isMyTurn = state.currentPlayerId === playerId;

  // Phase-specific actions
  switch (state.phase) {
    case 'faction_select':
      if (!hasSelectedFaction(state, playerId)) {
        actions.push('select_faction');
      }
      break;

    case 'starting_position':
      if (!hasPlacedStartingHq(state, playerId)) {
        actions.push('place_starting_hq');
      }
      break;

    case 'playing':
      if (!isMyTurn) break;

      // Turn phase-specific actions
      switch (state.turnPhase) {
        case 'recruit':
          if (state.troopsToPlace > 0) {
            actions.push('recruit');
          }
          // Can turn in cards during recruit phase
          if (canTurnInCards(state, playerId)) {
            actions.push('turn_in_cards');
          }
          // Can end recruit phase early (move to attack)
          if (state.troopsToPlace === 0) {
            actions.push('end_turn');
          }
          break;

        case 'attack':
          if (canAttack(state, playerId)) {
            actions.push('attack');
          }
          // Can use missiles during combat
          if (state.combat && canUseMissile(state, playerId)) {
            actions.push('use_missile');
          }
          actions.push('end_turn'); // Can skip attacking
          break;

        case 'maneuver':
          if (canManeuver(state, playerId)) {
            actions.push('maneuver');
          }
          actions.push('end_turn'); // Can skip maneuvering
          break;

        case 'end_turn':
          // Auto-transition, no player actions
          break;
      }
      break;

    case 'post_game':
      // Legacy actions for winner
      if (state.winner === playerId) {
        actions.push('legacy');
      }
      break;
  }

  return actions;
}

// =============================================================================
// State Queries
// =============================================================================

function hasSelectedFaction(state: MutableGameState, playerId: string): boolean {
  const player = state.players.get(playerId);
  return player?.faction !== undefined;
}

function hasPlacedStartingHq(state: MutableGameState, playerId: string): boolean {
  for (const territory of state.territories.values()) {
    if (territory.hq?.owner === playerId && territory.hq.isStartingHq) {
      return true;
    }
  }
  return false;
}

function canTurnInCards(state: MutableGameState, playerId: string): boolean {
  const player = state.players.get(playerId);
  if (!player) return false;
  // Must have at least 3 cards to potentially turn in
  return player.cards.length >= 3;
}

function canAttack(state: MutableGameState, playerId: string): boolean {
  // Check if player has any territory with 2+ troops adjacent to enemy territory
  for (const territory of state.territories.values()) {
    if (territory.owner !== playerId || territory.troops < 2) continue;

    // Check if any adjacent territory is enemy-controlled
    // This requires the board adjacency map - simplified check here
    // Full validation is in validators.ts
    return true;
  }
  return false;
}

function canManeuver(state: MutableGameState, playerId: string): boolean {
  // Check if player has any territory with 2+ troops
  for (const territory of state.territories.values()) {
    if (territory.owner === playerId && territory.troops > 1) {
      return true;
    }
  }
  return false;
}

function canUseMissile(state: MutableGameState, playerId: string): boolean {
  const player = state.players.get(playerId);
  if (!player || player.missiles <= 0) return false;
  
  // Must be in active combat
  if (!state.combat || !state.combat.isActive) return false;
  
  // Player must be attacker or defender
  return state.combat.attackerId === playerId || state.combat.defenderId === playerId;
}

// =============================================================================
// State Views
// =============================================================================

/**
 * Convert mutable state to readonly GameState
 */
export function toReadonlyState(state: MutableGameState): GameState {
  return {
    id: state.id,
    campaignId: state.campaignId,
    phase: state.phase,
    turnPhase: state.turnPhase,
    turnNumber: state.turnNumber,
    currentPlayerId: state.currentPlayerId,
    players: new Map(state.players),
    turnOrder: [...state.turnOrder],
    eliminatedPlayers: [...state.eliminatedPlayers],
    territories: new Map(state.territories),
    continents: new Map(state.continents),
    combat: state.combat,
    recruitment: state.recruitment,
    troopsToPlace: state.troopsToPlace,
    territoryDeckSize: state.territoryDeckSize,
    territoryDiscardSize: state.territoryDiscardSize,
    starsToWin: state.starsToWin,
    winner: state.winner,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
    lastActionAt: state.lastActionAt,
  };
}

/**
 * Get player-specific view of the game state
 */
export function getPlayerView(
  state: MutableGameState,
  playerId: string
): PlayerView {
  const myState = state.players.get(playerId);
  if (!myState) {
    throw new Error(`Player ${playerId} not found in game`);
  }

  const otherPlayers: PublicPlayerState[] = [];
  for (const [id, player] of state.players) {
    if (id === playerId) continue;
    otherPlayers.push(toPublicPlayerState(player));
  }

  const gameState = toReadonlyState(state);
  const { players: _players, ...gameStateWithoutPlayers } = gameState;

  return {
    gameState: gameStateWithoutPlayers,
    myState,
    otherPlayers,
    validActions: getValidActionTypes(state, playerId),
    isMyTurn: state.currentPlayerId === playerId,
  };
}

/**
 * Get spectator view of the game state
 */
export function getSpectatorView(state: MutableGameState): SpectatorView {
  const players: PublicPlayerState[] = [];
  for (const player of state.players.values()) {
    players.push(toPublicPlayerState(player));
  }

  const currentPlayer = state.players.get(state.currentPlayerId);
  const gameState = toReadonlyState(state);
  const { players: _players, ...gameStateWithoutPlayers } = gameState;

  return {
    gameState: gameStateWithoutPlayers,
    players,
    currentPlayerUsername: currentPlayer?.faction.name || 'Unknown',
  };
}

/**
 * Convert player state to public view
 */
function toPublicPlayerState(player: PlayerGameState): PublicPlayerState {
  return {
    playerId: player.playerId,
    username: player.faction.name, // Using faction name as display
    faction: player.faction,
    color: player.color,
    cardCount: player.cards.length,
    missionCount: player.missions.length,
    missiles: player.missiles,
    stars: player.stars,
    isEliminated: player.isEliminated,
    turnOrder: player.turnOrder,
  };
}

// =============================================================================
// Game Lifecycle
// =============================================================================

/**
 * Check if game should end (victory achieved or only one player left)
 */
export function shouldGameEnd(state: MutableGameState): boolean {
  // Check for victory condition
  if (state.winner) return true;

  // Check if only one player remains
  const activePlayers = state.turnOrder.filter(
    id => !state.eliminatedPlayers.includes(id)
  );
  
  return activePlayers.length <= 1;
}

/**
 * End the game and set winner
 */
export function endGame(
  state: MutableGameState,
  winnerId: string
): MutableGameState {
  state.winner = winnerId;
  state.phase = 'game_over';
  state.updatedAt = new Date();
  state.lastActionAt = new Date();
  
  return state;
}

/**
 * Check if all players have completed a phase action
 */
export function allPlayersCompleted(
  state: MutableGameState,
  checkFn: (state: MutableGameState, playerId: string) => boolean
): boolean {
  for (const playerId of state.turnOrder) {
    if (state.eliminatedPlayers.includes(playerId)) continue;
    if (!checkFn(state, playerId)) return false;
  }
  return true;
}

/**
 * Check if faction selection phase is complete
 */
export function isFactionSelectComplete(state: MutableGameState): boolean {
  return allPlayersCompleted(state, hasSelectedFaction);
}

/**
 * Check if starting position phase is complete
 */
export function isStartingPositionComplete(state: MutableGameState): boolean {
  return allPlayersCompleted(state, hasPlacedStartingHq);
}
