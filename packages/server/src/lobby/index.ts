/**
 * Lobby Module
 * 
 * Exports lobby service and handlers.
 */

// Service functions
export {
  createLobby,
  joinLobby,
  leaveLobby,
  setReady,
  sendChatMessage,
  sendSystemMessage,
  updateSettings,
  kickPlayer,
  startGame,
  getLobbyState,
  listLobbies,
  closeLobby,
  cleanupStaleLobbies,
  type LobbyResult,
  type LobbyErrorCode,
} from './service.js';

// Handler registration
export { registerLobbyHandlers, handleLobbyDisconnect } from './handlers.js';
