/**
 * WebSocket Module
 *
 * Provides WebSocket connectivity to the Risk Legacy server with:
 * - Automatic reconnection with exponential backoff
 * - Heartbeat for connection health monitoring
 * - Typed message handling
 * - Svelte 5 reactive store integration
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { ws, onLobbyUpdated } from '$lib/ws';
 *   import { onMount, onDestroy } from 'svelte';
 *
 *   let unsub: () => void;
 *
 *   onMount(() => {
 *     // Connect with optional auth token
 *     ws.connect(localStorage.getItem('token') || undefined);
 *
 *     // Subscribe to lobby updates
 *     unsub = onLobbyUpdated((lobby) => {
 *       console.log('Lobby updated:', lobby);
 *     });
 *   });
 *
 *   onDestroy(() => {
 *     unsub?.();
 *   });
 * </script>
 *
 * <p>Status: {ws.status}</p>
 * ```
 */

// Types
export type {
	ConnectionStatus,
	DisconnectReason,
	WSClientConfig,
	WSClientState,
	MessageHandler,
	Unsubscribe,
	WSEvent,
	WSEventListener
} from './types.js';

export { DEFAULT_WS_CONFIG, INITIAL_WS_STATE } from './types.js';

// Client
export { WSClient, getWSClient, createWSClient } from './client.js';

// Store
export { ws, useWebSocket, createMessageStore, createLatestMessageStore } from './store.js';

// Handlers
export {
	// Lobby handlers
	onLobbyUpdated,
	onLobbyCreated,
	onLobbyList,
	onPlayerJoinedLobby,
	onPlayerLeftLobby,
	onPlayerReadyChanged,
	onChatReceived,
	onGameStarting,
	// Game handlers
	onGameState,
	onTurnChanged,
	onActionResult,
	// Combat handlers
	onCombatStarted,
	onDiceRolled,
	onCombatEnded,
	onTerritoryCaptured,
	// Victory & Legacy handlers
	onPlayerEliminated,
	onVictory,
	onPackUnlocked,
	onLegacyPhase,
	onBoardModified,
	// Error handler
	onError,
	// Composite handlers
	onLobbyEvents,
	onCombatEvents
} from './handlers.js';
