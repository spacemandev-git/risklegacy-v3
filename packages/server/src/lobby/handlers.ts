/**
 * Lobby WebSocket Handlers
 * 
 * Registers message handlers for lobby-related WebSocket messages.
 */

import type { ServerWebSocket } from 'bun';
import { createServerMessage } from '@risklegacy/shared';
import { createHandlerRegistry } from '../ws/message-router.js';
import { connectionManager } from '../ws/connection-manager.js';
import type { AuthenticatedWSData } from '../auth/middleware.js';
import {
  createLobby,
  joinLobby,
  leaveLobby,
  setReady,
  sendChatMessage,
  updateSettings,
  kickPlayer,
  startGame,
  getLobbyState,
  listLobbies,
} from './service.js';

// =============================================================================
// Handler Registration
// =============================================================================

const lobbyHandlers = createHandlerRegistry();

/**
 * CREATE_LOBBY - Create a new game lobby
 */
lobbyHandlers.addAuthenticated('CREATE_LOBBY', async (ws, message, entry) => {
  const { campaignId, settings } = message.payload;

  const result = await createLobby(
    entry.userId,
    entry.username,
    campaignId,
    settings
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
    return;
  }

  // Join the room
  const { joinRoom } = await import('../ws/rooms.js');
  joinRoom(ws, result.data.id, 'lobby', false);

  // Send lobby created response
  connectionManager.send(ws, createServerMessage('LOBBY_CREATED', {
    lobby: result.data,
  }));
});

/**
 * JOIN_LOBBY - Join an existing lobby
 */
lobbyHandlers.addAuthenticated('JOIN_LOBBY', async (ws, message, entry) => {
  const { lobbyId } = message.payload;

  const result = await joinLobby(
    lobbyId,
    entry.userId,
    entry.username,
    ws,
    false // Not as spectator
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
    return;
  }

  // Send lobby state to the joining player
  connectionManager.send(ws, createServerMessage('LOBBY_UPDATED', {
    lobby: result.data,
  }));
});

/**
 * JOIN_AS_SPECTATOR - Join a lobby as a spectator
 */
lobbyHandlers.addAuthenticated('JOIN_AS_SPECTATOR', async (ws, message, entry) => {
  const { lobbyId } = message.payload;

  const result = await joinLobby(
    lobbyId,
    entry.userId,
    entry.username,
    ws,
    true // As spectator
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
    return;
  }

  // Send lobby state to the joining spectator
  connectionManager.send(ws, createServerMessage('LOBBY_UPDATED', {
    lobby: result.data,
  }));
});

/**
 * LEAVE_LOBBY - Leave the current lobby
 */
lobbyHandlers.addAuthenticated('LEAVE_LOBBY', async (ws, _message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  const result = await leaveLobby(
    conn.roomId,
    entry.userId,
    entry.username,
    ws,
    'left'
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * SET_READY - Toggle ready state
 */
lobbyHandlers.addAuthenticated('SET_READY', async (ws, message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  if (conn.isSpectator) {
    connectionManager.sendError(ws, 'SPECTATOR', 'Spectators cannot ready up');
    return;
  }

  const { ready } = message.payload;
  const result = await setReady(conn.roomId, entry.userId, ready);

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * START_GAME - Start the game (host only)
 */
lobbyHandlers.addAuthenticated('START_GAME', async (ws, _message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  const result = await startGame(conn.roomId, entry.userId);

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * SEND_CHAT - Send a chat message
 */
lobbyHandlers.addAuthenticated('SEND_CHAT', async (ws, message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  const { message: chatMessage } = message.payload;
  
  if (!chatMessage || chatMessage.trim().length === 0) {
    connectionManager.sendError(ws, 'INVALID_MESSAGE', 'Message cannot be empty');
    return;
  }

  const result = await sendChatMessage(
    conn.roomId,
    entry.userId,
    entry.username,
    chatMessage
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * UPDATE_LOBBY_SETTINGS - Update lobby settings (host only)
 */
lobbyHandlers.addAuthenticated('UPDATE_LOBBY_SETTINGS', async (ws, message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  const { settings } = message.payload;
  const result = await updateSettings(conn.roomId, entry.userId, settings);

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * KICK_PLAYER - Kick a player from lobby (host only)
 */
lobbyHandlers.addAuthenticated('KICK_PLAYER', async (ws, message, entry) => {
  const conn = connectionManager.getConnection(ws);
  if (!conn?.roomId || conn.roomType !== 'lobby') {
    connectionManager.sendError(ws, 'NOT_IN_LOBBY', 'You are not in a lobby');
    return;
  }

  const { playerId } = message.payload;
  
  // Get target username from lobby state
  const lobbyState = await getLobbyState(conn.roomId);
  if (!lobbyState) {
    connectionManager.sendError(ws, 'NOT_FOUND', 'Lobby not found');
    return;
  }

  const targetPlayer = [...lobbyState.players, ...lobbyState.spectators]
    .find(p => p.id === playerId);
  
  if (!targetPlayer) {
    connectionManager.sendError(ws, 'NOT_FOUND', 'Player not found in lobby');
    return;
  }

  const result = await kickPlayer(
    conn.roomId,
    entry.userId,
    playerId,
    targetPlayer.username
  );

  if (!result.success) {
    connectionManager.sendError(ws, result.code, result.error);
  }
});

/**
 * LIST_LOBBIES - Get list of open lobbies
 */
lobbyHandlers.addAuthenticated('LIST_LOBBIES', async (ws, message, _entry) => {
  const { campaignId } = message.payload;
  const lobbies = await listLobbies(campaignId);

  connectionManager.send(ws, createServerMessage('LOBBY_LIST', {
    lobbies,
  }));
});

/**
 * Register all lobby handlers with the message router
 */
export function registerLobbyHandlers(): void {
  lobbyHandlers.registerAll();
  console.log('Lobby handlers registered');
}

/**
 * Handle player disconnect from lobby
 */
export async function handleLobbyDisconnect(
  userId: string,
  username: string,
  lobbyId: string,
  ws: ServerWebSocket<AuthenticatedWSData>
): Promise<void> {
  await leaveLobby(lobbyId, userId, username, ws as any, 'disconnected');
}
