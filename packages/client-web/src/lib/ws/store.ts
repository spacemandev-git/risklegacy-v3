/**
 * WebSocket Store
 *
 * Svelte 5 rune-based reactive store for WebSocket client state.
 * Provides reactive access to connection status, authentication state,
 * and message handling.
 */

import { getWSClient } from './client.js';
import type {
	ConnectionStatus,
	MessageHandler,
	Unsubscribe,
	WSClientConfig
} from './types.js';
import type { ServerMessage, ClientMessage } from '@risklegacy/shared';

/**
 * WebSocket store state
 */
interface WSStoreState {
	status: ConnectionStatus;
	isAuthenticated: boolean;
	userId: string | null;
	lastError: string | null;
	reconnectAttempts: number;
}

/**
 * Creates a reactive WebSocket store using Svelte 5 runes
 */
function createWSStore() {
	// Get or create the WebSocket client
	const client = getWSClient();

	// Reactive state using $state rune (will be used in .svelte files)
	// For this module, we'll use a simple state object that gets updated
	let _state: WSStoreState = $state({
		status: 'disconnected',
		isAuthenticated: false,
		userId: null,
		lastError: null,
		reconnectAttempts: 0
	});

	// Sync state from client events
	client.onEvent((event) => {
		switch (event.type) {
			case 'connected':
				_state.status = 'connected';
				_state.lastError = null;
				_state.reconnectAttempts = 0;
				break;

			case 'disconnected':
				_state.status = 'disconnected';
				_state.isAuthenticated = false;
				_state.userId = null;
				break;

			case 'reconnecting':
				_state.status = 'reconnecting';
				_state.reconnectAttempts = event.attempt;
				break;

			case 'authenticated':
				_state.isAuthenticated = true;
				_state.userId = event.userId;
				break;

			case 'auth_failed':
				_state.isAuthenticated = false;
				_state.lastError = event.error;
				break;

			case 'error':
				_state.lastError = event.error;
				if (_state.status === 'connecting') {
					_state.status = 'error';
				}
				break;
		}
	});

	return {
		/**
		 * Get the reactive state (use with $derived or direct access in .svelte files)
		 */
		get state() {
			return _state;
		},

		/**
		 * Get the underlying WebSocket client
		 */
		get client() {
			return client;
		},

		/**
		 * Current connection status
		 */
		get status() {
			return _state.status;
		},

		/**
		 * Whether currently connected
		 */
		get isConnected() {
			return _state.status === 'connected';
		},

		/**
		 * Whether authenticated with server
		 */
		get isAuthenticated() {
			return _state.isAuthenticated;
		},

		/**
		 * Current user ID (if authenticated)
		 */
		get userId() {
			return _state.userId;
		},

		/**
		 * Last error message
		 */
		get lastError() {
			return _state.lastError;
		},

		/**
		 * Connect to the WebSocket server
		 */
		connect(token?: string) {
			_state.status = 'connecting';
			client.connect(token);
		},

		/**
		 * Disconnect from the server
		 */
		disconnect() {
			client.disconnect();
		},

		/**
		 * Authenticate with a JWT token
		 */
		authenticate(token: string): Promise<void> {
			return client.authenticate(token);
		},

		/**
		 * Send a typed message
		 */
		send(type: ClientMessage['type'], payload: ClientMessage['payload']) {
			client.send(type, payload);
		},

		/**
		 * Register a handler for a message type
		 */
		on<T extends ServerMessage['type']>(type: T, handler: MessageHandler<T>): Unsubscribe {
			return client.on(type, handler);
		},

		/**
		 * Update client configuration
		 */
		configure(config: Partial<WSClientConfig>) {
			client.updateConfig(config);
		},

		/**
		 * Register a handler for all WebSocket events
		 */
		onEvent(listener: import('./types.js').WSEventListener): Unsubscribe {
			return client.onEvent(listener);
		}
	};
}

// Export a singleton store
export const ws = createWSStore();

/**
 * Use WebSocket store hook for components
 * Provides a clean interface for components to interact with WebSocket
 */
export function useWebSocket() {
	return ws;
}

// =============================================================================
// Derived Stores (for convenience)
// =============================================================================

/**
 * Create a derived store that subscribes to specific message types
 * and accumulates messages in an array
 */
export function createMessageStore<T extends ServerMessage['type']>(
	type: T,
	maxMessages: number = 100
) {
	let messages = $state<Extract<ServerMessage, { type: T }>[]>([]);

	const unsub = ws.on(type, (msg) => {
		messages = [...messages.slice(-(maxMessages - 1)), msg as Extract<ServerMessage, { type: T }>];
	});

	return {
		get messages() {
			return messages;
		},
		clear() {
			messages = [];
		},
		destroy() {
			unsub();
		}
	};
}

/**
 * Create a store that tracks the latest message of a specific type
 */
export function createLatestMessageStore<T extends ServerMessage['type']>(type: T) {
	let latest = $state<Extract<ServerMessage, { type: T }> | null>(null);

	const unsub = ws.on(type, (msg) => {
		latest = msg as Extract<ServerMessage, { type: T }>;
	});

	return {
		get value() {
			return latest;
		},
		clear() {
			latest = null;
		},
		destroy() {
			unsub();
		}
	};
}
