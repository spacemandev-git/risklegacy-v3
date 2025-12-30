/**
 * WebSocket Module
 * 
 * Exports all WebSocket-related utilities and services.
 */

// Server
export { startServer, stopServer, getServer, getServerStats } from './server.js';
export type { WSServerConfig } from './server.js';

// Connection Manager
export { connectionManager } from './connection-manager.js';
export type { ConnectionEntry } from './connection-manager.js';

// Message Router
export {
  messageRouter,
  registerBuiltInHandlers,
  createHandlerRegistry,
} from './message-router.js';
export type { MessageHandler, AuthenticatedHandler } from './message-router.js';

// Rooms
export {
  roomRegistry,
  joinRoom,
  leaveRoom,
  getRoomMembers,
  getRoomPlayers,
  getRoomSpectators,
  isUserInRoom,
  getUserRoom,
  broadcastToRoom,
  broadcastToPlayers,
  broadcastToSpectators,
  broadcastDifferentiated,
  broadcastPersonalized,
  createLobby,
  getLobbyInfo,
  isLobbyHost,
  createGame,
  getGameInfo,
  migrateLobbyToGame,
} from './rooms.js';
export type { RoomType, RoomInfo, RoomMember } from './rooms.js';

// Sessions
export {
  sessionStore,
  getReconnectionInfo,
} from './session.js';
export type { SessionData, ReconnectionInfo } from './session.js';

// Heartbeat
export {
  heartbeatManager,
  markConnectionAlive,
  getConnectionHealth,
  DEFAULT_HEARTBEAT_CONFIG,
} from './heartbeat.js';
export type { HeartbeatConfig } from './heartbeat.js';
