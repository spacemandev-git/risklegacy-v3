/**
 * Application-wide constants for Risk Legacy client
 */

// WebSocket connection settings
export const WS_RECONNECT_DELAY_MS = 1000;
export const WS_MAX_RECONNECT_DELAY_MS = 30000;
export const WS_RECONNECT_BACKOFF_MULTIPLIER = 1.5;
export const WS_HEARTBEAT_INTERVAL_MS = 30000;
export const WS_HEARTBEAT_TIMEOUT_MS = 10000;

// Game board dimensions
export const BOARD_WIDTH = 2048;
export const BOARD_HEIGHT = 1536;
export const BOARD_MIN_ZOOM = 0.25;
export const BOARD_MAX_ZOOM = 2;

// Animation durations (ms)
export const DICE_ROLL_DURATION_MS = 500;
export const TROOP_MOVE_DURATION_MS = 300;
export const TERRITORY_HIGHLIGHT_DURATION_MS = 200;
export const COMBAT_CASUALTY_DURATION_MS = 400;

// UI settings
export const TOAST_DURATION_MS = 4000;
export const CHAT_MAX_MESSAGES = 100;

// Local storage keys
export const STORAGE_AUTH_TOKEN = 'risklegacy_auth_token';
export const STORAGE_PREFERENCES = 'risklegacy_preferences';
export const STORAGE_SOUND_ENABLED = 'risklegacy_sound_enabled';

// Faction colors (matching tailwind config)
export const FACTION_COLORS = {
	'die-mechaniker': '#4a5568',
	'saharan-republic': '#f59e0b',
	'khan-industries': '#10b981',
	'enclave-of-bear': '#ef4444',
	'imperial-balkania': '#8b5cf6'
} as const;

// Player colors (for when faction isn't assigned yet)
export const PLAYER_COLORS = [
	'#ef4444', // Red
	'#3b82f6', // Blue
	'#10b981', // Green
	'#f59e0b', // Amber
	'#8b5cf6' // Purple
] as const;

// Asset paths
export const ASSETS = {
	board: {
		original: '/assets/board/original.jpg',
		originalHighRes: '/assets/board/original-high-res.jpg'
	},
	sounds: {
		diceRoll: '/assets/sounds/dice-roll.mp3',
		combat: '/assets/sounds/combat.mp3',
		victory: '/assets/sounds/victory.mp3',
		turnStart: '/assets/sounds/turn-start.mp3'
	}
} as const;
