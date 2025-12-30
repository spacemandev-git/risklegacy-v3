// Re-export lib modules for easy importing
// This file will grow as we add more modules

// WebSocket module (Module 2.2)
export * from './ws/index.js';

// Authentication module (Module 2.3)
export { auth, useAuth } from './stores/auth.js';

// Lobby module (Module 2.4)
export { lobby, useLobby } from './stores/lobby.js';

// PixiJS module (Module 2.5)
export * from './pixi/index.js';

// Game state module (Module 2.9)
export { game, useGame } from './stores/game.js';
export { spectator, useSpectator } from './stores/spectator.js';

// Audio module (Module 2.12)
export * from './audio/index.js';

// Constants
export * from './constants.js';

// Types (excluding ConnectionStatus which is re-exported from ws module)
export type {
	Toast,
	UserPreferences,
	ViewportState,
	TerritorySelection,
	CombatUIState,
	LobbyListItem,
	ChatMessage
} from './types.js';
export { DEFAULT_PREFERENCES } from './types.js';
