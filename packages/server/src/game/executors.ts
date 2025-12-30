/**
 * Game Action Executors
 * 
 * Applies validated actions to the game state.
 * All executors assume the action has already been validated.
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
  StateChange,
  TerritoryState,
  PlayerGameState,
} from '@risklegacy/shared';
import { calculateRecruitment, calculateCardSetValue, type Board } from '@risklegacy/shared';
import { findWinner, isPlayerEliminated } from '@risklegacy/shared';
import type { MutableGameState } from './state-machine.js';
import {
  transitionTurnPhase,
  advanceTurn,
  endGame,
  isFactionSelectComplete,
  isStartingPositionComplete,
  transitionPhase,
} from './state-machine.js';

// =============================================================================
// Types
// =============================================================================

export interface ExecutionResult {
  success: boolean;
  state: MutableGameState;
  changes: StateChange[];
  error?: string;
}

// =============================================================================
// Main Executor
// =============================================================================

/**
 * Execute any game action
 */
export function executeAction(
  state: MutableGameState,
  playerId: string,
  action: GameAction,
  board: Board,
  cardSetsTurnedIn: number = 0
): ExecutionResult {
  const changes: StateChange[] = [];

  try {
    switch (action.type) {
      case 'recruit':
        return executeRecruit(state, playerId, action, changes);
      case 'attack':
        return executeAttack(state, playerId, action, changes);
      case 'maneuver':
        return executeManeuver(state, playerId, action, changes);
      case 'end_turn':
        return executeEndTurn(state, playerId, board, changes);
      case 'use_missile':
        return executeUseMissile(state, playerId, action, changes);
      case 'turn_in_cards':
        return executeTurnInCards(state, playerId, action, board, cardSetsTurnedIn, changes);
      case 'select_faction':
        return executeSelectFaction(state, playerId, action, changes);
      case 'place_starting_hq':
        return executePlaceStartingHq(state, playerId, action, board, changes);
      default:
        return { success: false, state, changes, error: 'Unknown action type' };
    }
  } catch (error) {
    return {
      success: false,
      state,
      changes,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// =============================================================================
// Phase Executors
// =============================================================================

/**
 * Execute troop placement
 */
function executeRecruit(
  state: MutableGameState,
  _playerId: string,
  action: RecruitAction,
  changes: StateChange[]
): ExecutionResult {
  for (const placement of action.placements) {
    const territory = state.territories.get(placement.territoryId)!;
    
    // Update territory troops
    const newTerritory: TerritoryState = {
      ...territory,
      troops: territory.troops + placement.troops,
    };
    state.territories.set(placement.territoryId, newTerritory);
    
    changes.push({
      type: 'troops_placed',
      territoryId: placement.territoryId,
      count: placement.troops,
    });
    
    state.troopsToPlace -= placement.troops;
  }

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // If all troops placed, can auto-advance to attack phase
  if (state.troopsToPlace === 0) {
    transitionTurnPhase(state, 'attack');
  }

  return { success: true, state, changes };
}

/**
 * Execute attack declaration (sets up combat state)
 */
function executeAttack(
  state: MutableGameState,
  playerId: string,
  action: AttackAction,
  changes: StateChange[]
): ExecutionResult {
  const fromTerritory = state.territories.get(action.from)!;
  const toTerritory = state.territories.get(action.to)!;

  // Set up combat state
  state.combat = {
    attackingFrom: action.from,
    defending: action.to,
    attackerId: playerId,
    defenderId: toTerritory.owner!,
    attackerTroops: fromTerritory.troops - 1, // 1 must stay behind
    defenderTroops: toTerritory.troops,
    rounds: [],
    isActive: true,
  };

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // Note: Combat resolution happens in combat system (Module 1.7)
  // This just declares the attack

  return { success: true, state, changes };
}

/**
 * Execute troop maneuver (fortify)
 */
function executeManeuver(
  state: MutableGameState,
  _playerId: string,
  action: ManeuverAction,
  changes: StateChange[]
): ExecutionResult {
  const fromTerritory = state.territories.get(action.from)!;
  const toTerritory = state.territories.get(action.to)!;

  // Move troops
  const newFrom: TerritoryState = {
    ...fromTerritory,
    troops: fromTerritory.troops - action.troops,
  };
  const newTo: TerritoryState = {
    ...toTerritory,
    troops: toTerritory.troops + action.troops,
  };

  state.territories.set(action.from, newFrom);
  state.territories.set(action.to, newTo);

  changes.push({
    type: 'troops_removed',
    territoryId: action.from,
    count: action.troops,
  });
  changes.push({
    type: 'troops_placed',
    territoryId: action.to,
    count: action.troops,
  });

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // Can only maneuver once per turn, auto-advance
  transitionTurnPhase(state, 'end_turn');

  return { success: true, state, changes };
}

/**
 * Execute end turn (or phase transition)
 */
function executeEndTurn(
  state: MutableGameState,
  _playerId: string,
  board: Board,
  changes: StateChange[]
): ExecutionResult {
  // Advance based on current phase
  switch (state.turnPhase) {
    case 'recruit':
      // Skip to attack if no troops to place
      transitionTurnPhase(state, 'attack');
      break;
    case 'attack':
      transitionTurnPhase(state, 'maneuver');
      break;
    case 'maneuver':
      transitionTurnPhase(state, 'end_turn');
      break;
    case 'end_turn':
      // End of turn - draw card if conquered territory
      // (Card drawing handled by combat system)
      
      // Check for victory
      const winner = findWinner(state.territories, state.players, state.starsToWin);
      if (winner) {
        endGame(state, winner);
        changes.push({ type: 'victory', playerId: winner });
        return { success: true, state, changes };
      }

      // Advance to next player
      advanceTurn(state);
      
      // Calculate recruitment for new player
      const newPlayer = state.players.get(state.currentPlayerId)!;
      const recruitment = calculateRecruitment(
        board,
        state.territories,
        state.continents,
        state.currentPlayerId,
        newPlayer.faction
      );
      state.recruitment = recruitment;
      state.troopsToPlace = recruitment.totalRecruitment;
      break;
  }

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  return { success: true, state, changes };
}

/**
 * Execute missile use in combat
 */
function executeUseMissile(
  state: MutableGameState,
  playerId: string,
  _action: UseMissileAction,
  changes: StateChange[]
): ExecutionResult {
  const player = state.players.get(playerId)!;
  
  // Decrement missile count
  const updatedPlayer: PlayerGameState = {
    ...player,
    missiles: player.missiles - 1,
  };
  state.players.set(playerId, updatedPlayer);

  changes.push({
    type: 'missile_used',
    playerId,
  });

  // The actual combat effect is handled in combat resolution
  // The combat system will check if missiles were used this round

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  return { success: true, state, changes };
}

/**
 * Execute card turn-in for troops
 */
function executeTurnInCards(
  state: MutableGameState,
  playerId: string,
  action: TurnInCardsAction,
  _board: Board,
  cardSetsTurnedIn: number,
  changes: StateChange[]
): ExecutionResult {
  const player = state.players.get(playerId)!;
  
  // Calculate bonus troops
  const setBonus = calculateCardSetValue(cardSetsTurnedIn);
  
  // Check for territory control bonus
  const cardTerritories: string[] = [];
  for (const cardId of action.cardIds) {
    const card = player.cards.find(c => c.id === cardId);
    if (card) {
      cardTerritories.push(card.territoryId);
    }
  }
  
  const controlled = new Set<string>();
  for (const [id, t] of state.territories) {
    if (t.owner === playerId) controlled.add(id);
  }
  
  let territoryBonus = 0;
  for (const territoryId of cardTerritories) {
    if (controlled.has(territoryId)) {
      territoryBonus += 2;
    }
  }

  const totalBonus = setBonus + territoryBonus;

  // Remove cards from player's hand
  const remainingCards = player.cards.filter(
    c => !action.cardIds.includes(c.id)
  );
  
  const updatedPlayer: PlayerGameState = {
    ...player,
    cards: remainingCards,
  };
  state.players.set(playerId, updatedPlayer);

  // Add troops to place
  state.troopsToPlace += totalBonus;

  // Update recruitment breakdown
  if (state.recruitment) {
    state.recruitment = {
      ...state.recruitment,
      cardBonus: state.recruitment.cardBonus + totalBonus,
      totalRecruitment: state.recruitment.totalRecruitment + totalBonus,
    };
  }

  changes.push({
    type: 'cards_turned_in',
    playerId,
    count: 3,
  });

  // Add to discard pile
  state.territoryDiscardSize += 3;

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  return { success: true, state, changes };
}

/**
 * Execute faction selection
 */
function executeSelectFaction(
  state: MutableGameState,
  playerId: string,
  _action: SelectFactionAction,
  changes: StateChange[]
): ExecutionResult {
  // This would normally load faction data from campaign
  // For now, create a placeholder faction
  // Full implementation would query campaign faction states
  
  const player = state.players.get(playerId);
  if (!player) {
    return { success: false, state, changes, error: 'Player not found' };
  }

  // Note: Full faction setup requires campaign data
  // The actual faction loading is handled by the game service
  // which has access to campaign state

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // Check if all players have selected
  if (isFactionSelectComplete(state)) {
    transitionPhase(state, 'starting_position');
  }

  return { success: true, state, changes };
}

/**
 * Execute starting HQ placement
 */
function executePlaceStartingHq(
  state: MutableGameState,
  playerId: string,
  action: PlaceStartingHqAction,
  board: Board,
  changes: StateChange[]
): ExecutionResult {
  const territory = state.territories.get(action.territoryId)!;

  // Place HQ and claim territory
  const newTerritory: TerritoryState = {
    ...territory,
    owner: playerId,
    troops: 1, // Start with 1 troop
    hq: {
      owner: playerId,
      isStartingHq: true,
    },
  };
  state.territories.set(action.territoryId, newTerritory);

  changes.push({
    type: 'troops_placed',
    territoryId: action.territoryId,
    count: 1,
  });

  state.updatedAt = new Date();
  state.lastActionAt = new Date();

  // Check if all players have placed HQs
  if (isStartingPositionComplete(state)) {
    // Distribute remaining territories
    distributeRemainingTerritories(state, board, changes);
    
    // Transition to playing
    transitionPhase(state, 'playing');
    
    // Set up first player's recruitment
    const firstPlayer = state.players.get(state.currentPlayerId)!;
    const recruitment = calculateRecruitment(
      board,
      state.territories,
      state.continents,
      state.currentPlayerId,
      firstPlayer.faction
    );
    state.recruitment = recruitment;
    state.troopsToPlace = recruitment.totalRecruitment;
  }

  return { success: true, state, changes };
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Distribute remaining territories after HQ placement
 * In Risk Legacy, this is done in turn order
 */
function distributeRemainingTerritories(
  state: MutableGameState,
  _board: Board,
  changes: StateChange[]
): void {
  // Get unoccupied territories
  const unoccupied: string[] = [];
  for (const [id, territory] of state.territories) {
    if (!territory.owner) {
      unoccupied.push(id);
    }
  }

  // Shuffle territories
  shuffleArray(unoccupied);

  // Distribute evenly among players
  const activePlayers = state.turnOrder.filter(
    id => !state.eliminatedPlayers.includes(id)
  );
  
  let playerIndex = 0;
  for (const territoryId of unoccupied) {
    const playerId = activePlayers[playerIndex % activePlayers.length]!;
    const territory = state.territories.get(territoryId)!;
    
    const newTerritory: TerritoryState = {
      ...territory,
      owner: playerId,
      troops: 1,
    };
    state.territories.set(territoryId, newTerritory);
    
    changes.push({
      type: 'troops_placed',
      territoryId,
      count: 1,
    });
    
    playerIndex++;
  }
}

/**
 * Fisher-Yates shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j]!, array[i]!];
  }
  return array;
}

// =============================================================================
// Combat Helpers (for use by combat system)
// =============================================================================

/**
 * Apply combat casualties
 */
export function applyCasualties(
  state: MutableGameState,
  attackerLosses: number,
  defenderLosses: number,
  changes: StateChange[]
): void {
  if (!state.combat) return;

  const attackFrom = state.territories.get(state.combat.attackingFrom)!;
  const defendAt = state.territories.get(state.combat.defending)!;

  // Apply attacker losses
  if (attackerLosses > 0) {
    const newAttackFrom: TerritoryState = {
      ...attackFrom,
      troops: attackFrom.troops - attackerLosses,
    };
    state.territories.set(state.combat.attackingFrom, newAttackFrom);
    changes.push({
      type: 'troops_removed',
      territoryId: state.combat.attackingFrom,
      count: attackerLosses,
    });
  }

  // Apply defender losses
  if (defenderLosses > 0) {
    const newDefendAt: TerritoryState = {
      ...defendAt,
      troops: defendAt.troops - defenderLosses,
    };
    state.territories.set(state.combat.defending, newDefendAt);
    changes.push({
      type: 'troops_removed',
      territoryId: state.combat.defending,
      count: defenderLosses,
    });
  }

  // Update combat state
  state.combat = {
    ...state.combat,
    attackerTroops: state.combat.attackerTroops - attackerLosses,
    defenderTroops: state.combat.defenderTroops - defenderLosses,
  };
}

/**
 * Capture territory after winning combat
 */
export function captureTerritory(
  state: MutableGameState,
  movingTroops: number,
  changes: StateChange[]
): void {
  if (!state.combat) return;

  const attackFrom = state.territories.get(state.combat.attackingFrom)!;
  const defendAt = state.territories.get(state.combat.defending)!;
  const previousOwner = defendAt.owner;

  // Move troops to captured territory
  const newAttackFrom: TerritoryState = {
    ...attackFrom,
    troops: attackFrom.troops - movingTroops,
  };
  
  const newDefendAt: TerritoryState = {
    ...defendAt,
    owner: state.combat.attackerId,
    troops: movingTroops,
  };

  state.territories.set(state.combat.attackingFrom, newAttackFrom);
  state.territories.set(state.combat.defending, newDefendAt);

  changes.push({
    type: 'territory_captured',
    territoryId: state.combat.defending,
    from: previousOwner!,
    to: state.combat.attackerId,
  });

  // Check if defender is eliminated
  if (previousOwner && isPlayerEliminated(state.territories, previousOwner)) {
    state.eliminatedPlayers.push(previousOwner);
    
    const player = state.players.get(previousOwner)!;
    state.players.set(previousOwner, {
      ...player,
      isEliminated: true,
    });

    changes.push({
      type: 'player_eliminated',
      playerId: previousOwner,
    });

    // Check if HQ was demolished
    if (defendAt.hq?.owner === previousOwner) {
      changes.push({
        type: 'hq_demolished',
        playerId: previousOwner,
        territoryId: state.combat.defending,
      });
    }
  }

  // End combat
  state.combat = {
    ...state.combat,
    isActive: false,
    result: {
      winner: 'attacker',
      territoryCaptured: true,
      attackerLosses: state.combat.rounds.reduce((sum, r) => sum + r.attackerCasualties, 0),
      defenderLosses: state.combat.rounds.reduce((sum, r) => sum + r.defenderCasualties, 0),
      defenderEliminated: isPlayerEliminated(state.territories, previousOwner!),
    },
  };
}

/**
 * End combat without capture (defender wins or attacker retreats)
 */
export function endCombatWithoutCapture(
  state: MutableGameState,
  winner: 'attacker' | 'defender'
): void {
  if (!state.combat) return;

  state.combat = {
    ...state.combat,
    isActive: false,
    result: {
      winner,
      territoryCaptured: false,
      attackerLosses: state.combat.rounds.reduce((sum, r) => sum + r.attackerCasualties, 0),
      defenderLosses: state.combat.rounds.reduce((sum, r) => sum + r.defenderCasualties, 0),
      defenderEliminated: false,
    },
  };
}
