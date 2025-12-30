/**
 * Combat WebSocket Handlers
 * 
 * Handles the combat message flow:
 * - Attack declaration
 * - Dice selection
 * - Combat continuation
 * - Troop movement after capture
 */

import { createServerMessage } from '@risklegacy/shared';
import { createHandlerRegistry } from '../../ws/message-router.js';
import { connectionManager } from '../../ws/connection-manager.js';
import {
  resolveCombatRound,
  endCombat,
  retreatFromCombat,
} from './service.js';
import type { MutableGameState } from '../state-machine.js';

// =============================================================================
// In-Memory Game State Access
// =============================================================================

// Note: This would normally import from game service
// For now, we'll use a simple registry that game service populates
const gameStates = new Map<string, MutableGameState>();

export function registerGameState(gameId: string, state: MutableGameState): void {
  gameStates.set(gameId, state);
}

export function getGameStateForCombat(gameId: string): MutableGameState | undefined {
  return gameStates.get(gameId);
}

// =============================================================================
// Handler Registration
// =============================================================================

const combatHandlers = createHandlerRegistry();

/**
 * SELECT_DICE - Both attacker and defender select dice count
 * In Risk, typically defender auto-selects max dice, but can choose
 */
combatHandlers.addAuthenticated('SELECT_DICE', async (ws, message, entry) => {
  const { count } = message.payload as { count: 1 | 2 | 3 };
  const userId = entry.userId!;

  // Get game from user's room
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.roomId || !connEntry.roomId.startsWith('game:')) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_GAME',
      message: 'You are not in a game',
    }));
    return;
  }

  const gameId = connEntry.roomId.replace('game:', '');
  const state = getGameStateForCombat(gameId);
  
  if (!state) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'GAME_NOT_FOUND',
      message: 'Game not found',
    }));
    return;
  }

  if (!state.combat || !state.combat.isActive) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NO_COMBAT',
      message: 'No active combat',
    }));
    return;
  }

  const combat = state.combat;
  const isAttacker = combat.attackerId === userId;
  const isDefender = combat.defenderId === userId;

  if (!isAttacker && !isDefender) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_COMBAT',
      message: 'You are not involved in this combat',
    }));
    return;
  }

  // For simplicity, we'll auto-resolve when attacker selects dice
  // In a full implementation, we'd wait for both players
  if (isAttacker) {
    // Defender auto-selects max dice
    const defenderDice = Math.min(2, combat.defenderTroops) as 1 | 2;
    
    const result = resolveCombatRound(state, count, defenderDice);
    
    if ('error' in result) {
      connectionManager.send(ws, createServerMessage('ERROR', {
        code: 'COMBAT_ERROR',
        message: result.error,
      }));
      return;
    }

    // Broadcast dice roll result
    const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
    for (const roomEntry of roomEntries) {
      connectionManager.send(roomEntry.ws, createServerMessage('DICE_ROLLED', {
        round: result.round,
      }));
    }

    // If combat ended, send combat ended message
    if (result.combatEnded) {
      if (result.territoryCaptured) {
        // Need to wait for troop movement
        connectionManager.send(ws, createServerMessage('COMBAT_ENDED', {
          result: {
            winner: 'attacker' as const,
            territoryCaptured: true,
            attackerLosses: result.attackerCasualties,
            defenderLosses: result.defenderCasualties,
          },
        }));
      } else {
        // Attacker couldn't continue
        endCombat(state);
        const combatResult = state.combat?.result;
        if (combatResult) {
          for (const roomEntry of roomEntries) {
            connectionManager.send(roomEntry.ws, createServerMessage('COMBAT_ENDED', {
              result: combatResult,
            }));
          }
        }
      }
    }
  }
});

/**
 * CONTINUE_ATTACK - Attacker decides whether to continue attacking
 */
combatHandlers.addAuthenticated('CONTINUE_ATTACK', async (ws, message, entry) => {
  const { continue: shouldContinue } = message.payload as { continue: boolean };
  const userId = entry.userId!;

  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.roomId || !connEntry.roomId.startsWith('game:')) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_GAME',
      message: 'You are not in a game',
    }));
    return;
  }

  const gameId = connEntry.roomId.replace('game:', '');
  const state = getGameStateForCombat(gameId);
  
  if (!state || !state.combat) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NO_COMBAT',
      message: 'No active combat',
    }));
    return;
  }

  if (state.combat.attackerId !== userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_ATTACKER',
      message: 'Only the attacker can decide to continue',
    }));
    return;
  }

  if (!shouldContinue) {
    // Retreat
    retreatFromCombat(state);
    const combatResult = state.combat?.result;
    if (combatResult) {
      const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
      for (const roomEntry of roomEntries) {
        connectionManager.send(roomEntry.ws, createServerMessage('COMBAT_ENDED', {
          result: combatResult,
        }));
      }
    }
  }
  // If continuing, wait for next SELECT_DICE message
});

/**
 * MOVE_TROOPS_AFTER_CAPTURE - Move troops into captured territory
 */
combatHandlers.addAuthenticated('MOVE_TROOPS_AFTER_CAPTURE', async (ws, message, entry) => {
  const { troops } = message.payload as { troops: number };
  const userId = entry.userId!;

  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.roomId || !connEntry.roomId.startsWith('game:')) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_GAME',
      message: 'You are not in a game',
    }));
    return;
  }

  const gameId = connEntry.roomId.replace('game:', '');
  const state = getGameStateForCombat(gameId);
  
  if (!state || !state.combat) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NO_COMBAT',
      message: 'No combat to complete',
    }));
    return;
  }

  if (state.combat.attackerId !== userId) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_ATTACKER',
      message: 'Only the attacker can move troops',
    }));
    return;
  }

  // Territory should already be captured if we're here
  if (state.combat.defenderTroops > 0) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_CAPTURED',
      message: 'Territory has not been captured',
    }));
    return;
  }

  const result = endCombat(state, troops);
  
  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'MOVE_ERROR',
      message: result.error || 'Failed to move troops',
    }));
    return;
  }

  // Broadcast territory capture
  const roomEntries = connectionManager.getRoomEntries(connEntry.roomId);
  
  const combat = state.combat;
  if (!combat) return;

  for (const roomEntry of roomEntries) {
    if (result.territoryCaptured) {
      connectionManager.send(roomEntry.ws, createServerMessage('TERRITORY_CAPTURED', {
        territoryId: combat.defending,
        territoryName: combat.defending, // Would lookup actual name
        fromPlayerId: combat.defenderId,
        toPlayerId: combat.attackerId,
      }));
    }

    if (result.defenderEliminated) {
      const eliminatedPlayer = state.players.get(combat.defenderId);
      connectionManager.send(roomEntry.ws, createServerMessage('PLAYER_ELIMINATED', {
        playerId: combat.defenderId,
        username: eliminatedPlayer?.faction.name || 'Unknown',
        eliminatedBy: combat.attackerId,
        canRejoin: false,
      }));
    }
  }
});

/**
 * Register all combat handlers with the message router
 */
export function registerCombatHandlers(): void {
  combatHandlers.registerAll();
  console.log('Combat handlers registered');
}
