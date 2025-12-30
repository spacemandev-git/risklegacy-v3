/**
 * Game WebSocket Handlers
 * 
 * Registers message handlers for game-related WebSocket messages.
 */

import { createServerMessage } from '@risklegacy/shared';
import { createHandlerRegistry } from '../ws/message-router.js';
import { connectionManager } from '../ws/connection-manager.js';
import {
  getGameState,
  getGamePlayerView,
  getGameSpectatorView,
  processAction,
} from './service.js';

// =============================================================================
// Handler Registration
// =============================================================================

const gameHandlers = createHandlerRegistry();

/**
 * GAME_ACTION - Process a game action
 * Uses the existing GAME_ACTION message type from shared
 */
gameHandlers.addAuthenticated('GAME_ACTION', async (ws, message, entry) => {
  const { action } = message.payload as { action: any };
  const userId = entry.userId!;
  
  // Get the game ID from the user's current room
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.roomId || !connEntry.roomId.startsWith('game:')) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_GAME',
      message: 'You are not in a game',
    }));
    return;
  }
  
  const gameId = connEntry.roomId.replace('game:', '');

  // Process the action
  const result = await processAction(gameId, userId, action);

  if (!result.success) {
    connectionManager.send(ws, createServerMessage('ACTION_RESULT', {
      success: false,
      error: result.error,
      action,
    }));
    return;
  }

  // Broadcast state update to all players in the room
  const roomId = connEntry.roomId;
  const roomEntries = connectionManager.getRoomEntries(roomId);
  
  for (const roomEntry of roomEntries) {
    if (!roomEntry.userId) continue;
    
    if (roomEntry.isSpectator) {
      // Send spectator view
      const viewResult = await getGameSpectatorView(gameId);
      if (viewResult.success) {
        connectionManager.send(roomEntry.ws, createServerMessage('GAME_STATE', {
          view: viewResult.data,
          isSpectator: true,
        }));
      }
    } else {
      // Send player view
      const viewResult = await getGamePlayerView(gameId, roomEntry.userId);
      if (viewResult.success) {
        connectionManager.send(roomEntry.ws, createServerMessage('GAME_STATE', {
          view: viewResult.data,
          isSpectator: false,
        }));
      }
    }
  }

  // Confirm action to sender
  connectionManager.send(ws, createServerMessage('ACTION_RESULT', {
    success: true,
    action,
  }));
});

/**
 * REQUEST_STATE - Request current game state
 */
gameHandlers.addAuthenticated('REQUEST_STATE', async (ws, _message, entry) => {
  const userId = entry.userId!;
  
  // Get the game ID from the user's current room
  const connEntry = connectionManager.getConnection(ws);
  if (!connEntry?.roomId || !connEntry.roomId.startsWith('game:')) {
    connectionManager.send(ws, createServerMessage('ERROR', {
      code: 'NOT_IN_GAME',
      message: 'You are not in a game',
    }));
    return;
  }
  
  const gameId = connEntry.roomId.replace('game:', '');

  if (connEntry.isSpectator) {
    const viewResult = await getGameSpectatorView(gameId);
    if (viewResult.success) {
      connectionManager.send(ws, createServerMessage('GAME_STATE', {
        view: viewResult.data,
        isSpectator: true,
      }));
    }
  } else {
    const viewResult = await getGamePlayerView(gameId, userId);
    if (viewResult.success) {
      connectionManager.send(ws, createServerMessage('GAME_STATE', {
        view: viewResult.data,
        isSpectator: false,
      }));
    }
  }
});

/**
 * Register all game handlers with the message router
 */
export function registerGameHandlers(): void {
  gameHandlers.registerAll();
  console.log('Game handlers registered');
}

// =============================================================================
// Game Room Helpers (for use by other modules)
// =============================================================================

/**
 * Join a player to a game room (called from lobby when game starts)
 */
export async function joinGameRoom(
  gameId: string,
  userId: string,
  asSpectator: boolean = false
): Promise<boolean> {
  const connections = connectionManager.getConnectionsByUser(userId);
  if (connections.length === 0) return false;

  const roomId = `game:${gameId}`;
  
  // Validate game exists
  const stateResult = await getGameState(gameId);
  if (!stateResult.success) return false;

  // Check if player is in the game
  const isPlayer = stateResult.data.turnOrder.includes(userId);
  const isSpectator = asSpectator || !isPlayer;

  // Join the primary connection to the room
  const ws = connections[0]!;
  connectionManager.joinRoom(ws, roomId, 'game', isSpectator);

  // Send initial state
  if (isSpectator) {
    const viewResult = await getGameSpectatorView(gameId);
    if (viewResult.success) {
      connectionManager.send(ws, createServerMessage('GAME_STATE', {
        view: viewResult.data,
        isSpectator: true,
      }));
    }
  } else {
    const viewResult = await getGamePlayerView(gameId, userId);
    if (viewResult.success) {
      connectionManager.send(ws, createServerMessage('GAME_STATE', {
        view: viewResult.data,
        isSpectator: false,
      }));
    }
  }

  return true;
}

/**
 * Broadcast game state update to all players in a game room
 */
export async function broadcastGameState(gameId: string): Promise<void> {
  const roomId = `game:${gameId}`;
  const roomEntries = connectionManager.getRoomEntries(roomId);

  for (const entry of roomEntries) {
    if (!entry.userId) continue;

    if (entry.isSpectator) {
      const viewResult = await getGameSpectatorView(gameId);
      if (viewResult.success) {
        connectionManager.send(entry.ws, createServerMessage('GAME_STATE', {
          view: viewResult.data,
          isSpectator: true,
        }));
      }
    } else {
      const viewResult = await getGamePlayerView(gameId, entry.userId);
      if (viewResult.success) {
        connectionManager.send(entry.ws, createServerMessage('GAME_STATE', {
          view: viewResult.data,
          isSpectator: false,
        }));
      }
    }
  }
}
