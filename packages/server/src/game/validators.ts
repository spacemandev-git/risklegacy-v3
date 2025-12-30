/**
 * Game Action Validators
 * 
 * Validates whether a player can perform a specific action
 * given the current game state.
 */

import type {
  GameAction,
  RecruitAction,
  AttackAction,
  ManeuverAction,
  UseMissileAction,
  TurnInCardsAction,
  SelectFactionAction,
  PlaceStartingHqAction,
} from '@risklegacy/shared';
import { isAdjacent, hasConnectedPath, type Board } from '@risklegacy/shared';
import { isValidCardSet } from '@risklegacy/shared';
import type { MutableGameState } from './state-machine.js';

// =============================================================================
// Types
// =============================================================================

export interface ValidationResult {
  valid: boolean;
  error?: string;
  code?: ValidationErrorCode;
}

export type ValidationErrorCode =
  | 'NOT_YOUR_TURN'
  | 'INVALID_PHASE'
  | 'INVALID_TURN_PHASE'
  | 'INVALID_ACTION'
  | 'INVALID_TERRITORY'
  | 'NOT_YOUR_TERRITORY'
  | 'NOT_ENOUGH_TROOPS'
  | 'NOT_ADJACENT'
  | 'NO_PATH'
  | 'INVALID_DICE_COUNT'
  | 'INVALID_CARD_SET'
  | 'NO_MISSILES'
  | 'NOT_IN_COMBAT'
  | 'FACTION_TAKEN'
  | 'TERRITORY_OCCUPIED'
  | 'ALREADY_COMPLETED';

const valid = (): ValidationResult => ({ valid: true });
const invalid = (error: string, code: ValidationErrorCode): ValidationResult => ({
  valid: false,
  error,
  code,
});

// =============================================================================
// Main Validator
// =============================================================================

/**
 * Validate any game action
 */
export function validateAction(
  state: MutableGameState,
  playerId: string,
  action: GameAction,
  board: Board
): ValidationResult {
  switch (action.type) {
    case 'recruit':
      return validateRecruit(state, playerId, action, board);
    case 'attack':
      return validateAttack(state, playerId, action, board);
    case 'maneuver':
      return validateManeuver(state, playerId, action, board);
    case 'end_turn':
      return validateEndTurn(state, playerId);
    case 'use_missile':
      return validateUseMissile(state, playerId, action);
    case 'turn_in_cards':
      return validateTurnInCards(state, playerId, action);
    case 'select_faction':
      return validateSelectFaction(state, playerId, action);
    case 'place_starting_hq':
      return validatePlaceStartingHq(state, playerId, action, board);
    default:
      return invalid('Unknown action type', 'INVALID_ACTION');
  }
}

// =============================================================================
// Phase Validators
// =============================================================================

/**
 * Validate recruit action (placing troops)
 */
export function validateRecruit(
  state: MutableGameState,
  playerId: string,
  action: RecruitAction,
  _board: Board
): ValidationResult {
  // Must be playing phase
  if (state.phase !== 'playing') {
    return invalid('Game is not in playing phase', 'INVALID_PHASE');
  }

  // Must be recruit phase
  if (state.turnPhase !== 'recruit') {
    return invalid('Not in recruit phase', 'INVALID_TURN_PHASE');
  }

  // Must be player's turn
  if (state.currentPlayerId !== playerId) {
    return invalid('Not your turn', 'NOT_YOUR_TURN');
  }

  // Calculate total troops being placed
  let totalPlacing = 0;
  for (const placement of action.placements) {
    // Validate territory exists and is owned by player
    const territory = state.territories.get(placement.territoryId);
    if (!territory) {
      return invalid(`Territory ${placement.territoryId} does not exist`, 'INVALID_TERRITORY');
    }
    if (territory.owner !== playerId) {
      return invalid(`Territory ${placement.territoryId} is not yours`, 'NOT_YOUR_TERRITORY');
    }
    if (placement.troops <= 0) {
      return invalid('Must place at least 1 troop', 'NOT_ENOUGH_TROOPS');
    }
    totalPlacing += placement.troops;
  }

  // Check player has enough troops to place
  if (totalPlacing > state.troopsToPlace) {
    return invalid(
      `Trying to place ${totalPlacing} troops but only ${state.troopsToPlace} available`,
      'NOT_ENOUGH_TROOPS'
    );
  }

  return valid();
}

/**
 * Validate attack action
 */
export function validateAttack(
  state: MutableGameState,
  playerId: string,
  action: AttackAction,
  board: Board
): ValidationResult {
  // Must be playing phase
  if (state.phase !== 'playing') {
    return invalid('Game is not in playing phase', 'INVALID_PHASE');
  }

  // Must be attack phase
  if (state.turnPhase !== 'attack') {
    return invalid('Not in attack phase', 'INVALID_TURN_PHASE');
  }

  // Must be player's turn
  if (state.currentPlayerId !== playerId) {
    return invalid('Not your turn', 'NOT_YOUR_TURN');
  }

  // Cannot attack if already in combat
  if (state.combat && state.combat.isActive) {
    return invalid('Already in combat', 'NOT_IN_COMBAT');
  }

  // Validate attacking territory
  const fromTerritory = state.territories.get(action.from);
  if (!fromTerritory) {
    return invalid(`Territory ${action.from} does not exist`, 'INVALID_TERRITORY');
  }
  if (fromTerritory.owner !== playerId) {
    return invalid(`Territory ${action.from} is not yours`, 'NOT_YOUR_TERRITORY');
  }

  // Validate defending territory
  const toTerritory = state.territories.get(action.to);
  if (!toTerritory) {
    return invalid(`Territory ${action.to} does not exist`, 'INVALID_TERRITORY');
  }
  if (toTerritory.owner === playerId) {
    return invalid('Cannot attack your own territory', 'NOT_YOUR_TERRITORY');
  }

  // Check adjacency
  if (!isAdjacent(board, action.from, action.to)) {
    return invalid('Territories are not adjacent', 'NOT_ADJACENT');
  }

  // Must have at least 2 troops to attack (1 must stay behind)
  if (fromTerritory.troops < 2) {
    return invalid('Need at least 2 troops to attack', 'NOT_ENOUGH_TROOPS');
  }

  // Validate dice count (1-3, but limited by available troops)
  const maxDice = Math.min(3, fromTerritory.troops - 1);
  if (action.diceCount < 1 || action.diceCount > maxDice) {
    return invalid(
      `Invalid dice count. Can use 1-${maxDice} dice`,
      'INVALID_DICE_COUNT'
    );
  }

  return valid();
}

/**
 * Validate maneuver action (fortify)
 */
export function validateManeuver(
  state: MutableGameState,
  playerId: string,
  action: ManeuverAction,
  board: Board
): ValidationResult {
  // Must be playing phase
  if (state.phase !== 'playing') {
    return invalid('Game is not in playing phase', 'INVALID_PHASE');
  }

  // Must be maneuver phase
  if (state.turnPhase !== 'maneuver') {
    return invalid('Not in maneuver phase', 'INVALID_TURN_PHASE');
  }

  // Must be player's turn
  if (state.currentPlayerId !== playerId) {
    return invalid('Not your turn', 'NOT_YOUR_TURN');
  }

  // Validate source territory
  const fromTerritory = state.territories.get(action.from);
  if (!fromTerritory) {
    return invalid(`Territory ${action.from} does not exist`, 'INVALID_TERRITORY');
  }
  if (fromTerritory.owner !== playerId) {
    return invalid(`Territory ${action.from} is not yours`, 'NOT_YOUR_TERRITORY');
  }

  // Validate destination territory
  const toTerritory = state.territories.get(action.to);
  if (!toTerritory) {
    return invalid(`Territory ${action.to} does not exist`, 'INVALID_TERRITORY');
  }
  if (toTerritory.owner !== playerId) {
    return invalid(`Territory ${action.to} is not yours`, 'NOT_YOUR_TERRITORY');
  }

  // Cannot maneuver to same territory
  if (action.from === action.to) {
    return invalid('Cannot maneuver to the same territory', 'INVALID_TERRITORY');
  }

  // Must have enough troops (at least 1 must stay)
  if (action.troops <= 0 || action.troops >= fromTerritory.troops) {
    return invalid(
      `Invalid troop count. Can move 1-${fromTerritory.troops - 1} troops`,
      'NOT_ENOUGH_TROOPS'
    );
  }

  // Must have connected path through controlled territories
  const controlled = new Set<string>();
  for (const [id, t] of state.territories) {
    if (t.owner === playerId) controlled.add(id);
  }

  if (!hasConnectedPath(board, action.from, action.to, controlled)) {
    return invalid('No connected path between territories', 'NO_PATH');
  }

  return valid();
}

/**
 * Validate end turn action
 */
export function validateEndTurn(
  state: MutableGameState,
  playerId: string
): ValidationResult {
  // Must be playing phase
  if (state.phase !== 'playing') {
    return invalid('Game is not in playing phase', 'INVALID_PHASE');
  }

  // Must be player's turn
  if (state.currentPlayerId !== playerId) {
    return invalid('Not your turn', 'NOT_YOUR_TURN');
  }

  // Cannot end turn during recruit if troops remain
  if (state.turnPhase === 'recruit' && state.troopsToPlace > 0) {
    return invalid(
      `Must place remaining ${state.troopsToPlace} troops`,
      'NOT_ENOUGH_TROOPS'
    );
  }

  // Cannot end turn during active combat
  if (state.combat && state.combat.isActive) {
    return invalid('Cannot end turn during active combat', 'NOT_IN_COMBAT');
  }

  return valid();
}

/**
 * Validate missile usage
 */
export function validateUseMissile(
  state: MutableGameState,
  playerId: string,
  _action: UseMissileAction
): ValidationResult {
  // Must be in combat
  if (!state.combat || !state.combat.isActive) {
    return invalid('Not in combat', 'NOT_IN_COMBAT');
  }

  // Player must be involved in combat
  const isAttacker = state.combat.attackerId === playerId;
  const isDefender = state.combat.defenderId === playerId;
  if (!isAttacker && !isDefender) {
    return invalid('You are not involved in this combat', 'NOT_IN_COMBAT');
  }

  // Check player has missiles
  const player = state.players.get(playerId);
  if (!player || player.missiles <= 0) {
    return invalid('No missiles available', 'NO_MISSILES');
  }

  return valid();
}

/**
 * Validate card turn-in
 */
export function validateTurnInCards(
  state: MutableGameState,
  playerId: string,
  action: TurnInCardsAction
): ValidationResult {
  // Must be recruit phase (cards can be turned in at start of turn)
  if (state.phase !== 'playing' || state.turnPhase !== 'recruit') {
    return invalid('Can only turn in cards during recruit phase', 'INVALID_TURN_PHASE');
  }

  // Must be player's turn
  if (state.currentPlayerId !== playerId) {
    return invalid('Not your turn', 'NOT_YOUR_TURN');
  }

  // Must have exactly 3 cards selected
  if (action.cardIds.length !== 3) {
    return invalid('Must turn in exactly 3 cards', 'INVALID_CARD_SET');
  }

  // Validate player owns the cards
  const player = state.players.get(playerId);
  if (!player) {
    return invalid('Player not found', 'INVALID_ACTION');
  }

  const cardSymbols: string[] = [];
  for (const cardId of action.cardIds) {
    const card = player.cards.find(c => c.id === cardId);
    if (!card) {
      return invalid(`Card ${cardId} not in your hand`, 'INVALID_CARD_SET');
    }
    cardSymbols.push(card.symbol);
  }

  // Validate it's a valid set
  if (!isValidCardSet(cardSymbols)) {
    return invalid('Invalid card combination', 'INVALID_CARD_SET');
  }

  return valid();
}

/**
 * Validate faction selection
 */
export function validateSelectFaction(
  state: MutableGameState,
  playerId: string,
  action: SelectFactionAction
): ValidationResult {
  // Must be faction select phase
  if (state.phase !== 'faction_select') {
    return invalid('Not in faction selection phase', 'INVALID_PHASE');
  }

  // Check player hasn't already selected
  const player = state.players.get(playerId);
  if (player?.faction) {
    return invalid('Already selected a faction', 'ALREADY_COMPLETED');
  }

  // Check faction isn't already taken
  for (const p of state.players.values()) {
    if (p.faction?.id === action.factionId) {
      return invalid('Faction already taken', 'FACTION_TAKEN');
    }
  }

  // Validate power choice (0 or 1)
  if (action.powerChoice !== 0 && action.powerChoice !== 1) {
    return invalid('Invalid power choice', 'INVALID_ACTION');
  }

  return valid();
}

/**
 * Validate starting HQ placement
 */
export function validatePlaceStartingHq(
  state: MutableGameState,
  playerId: string,
  action: PlaceStartingHqAction,
  _board: Board
): ValidationResult {
  // Must be starting position phase
  if (state.phase !== 'starting_position') {
    return invalid('Not in starting position phase', 'INVALID_PHASE');
  }

  // Check player hasn't already placed HQ
  for (const territory of state.territories.values()) {
    if (territory.hq?.owner === playerId && territory.hq.isStartingHq) {
      return invalid('Already placed starting HQ', 'ALREADY_COMPLETED');
    }
  }

  // Validate territory exists
  const territory = state.territories.get(action.territoryId);
  if (!territory) {
    return invalid(`Territory ${action.territoryId} does not exist`, 'INVALID_TERRITORY');
  }

  // Territory must not have an HQ already
  if (territory.hq) {
    return invalid('Territory already has an HQ', 'TERRITORY_OCCUPIED');
  }

  // In Risk Legacy, there are specific starting territory rules
  // (territories with cities founded by you, or specific distribution)
  // For now, we'll allow any unoccupied territory
  // Full rules would check for city founder rights

  return valid();
}

// =============================================================================
// Helper Validators
// =============================================================================

/**
 * Validate player is in game
 */
export function validatePlayerInGame(
  state: MutableGameState,
  playerId: string
): ValidationResult {
  if (!state.players.has(playerId)) {
    return invalid('Player not in this game', 'INVALID_ACTION');
  }
  return valid();
}

/**
 * Validate player is not eliminated
 */
export function validatePlayerActive(
  state: MutableGameState,
  playerId: string
): ValidationResult {
  if (state.eliminatedPlayers.includes(playerId)) {
    return invalid('Player is eliminated', 'INVALID_ACTION');
  }
  return valid();
}
