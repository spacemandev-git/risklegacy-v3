/**
 * WebSocket client-specific types
 *
 * Extends shared message types with client-specific state and handlers.
 */

import type { ServerMessage, ClientMessage } from '@risklegacy/shared';

/**
 * WebSocket connection status
 */
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';

/**
 * Reason for disconnection
 */
export type DisconnectReason = 'manual' | 'error' | 'server_close' | 'timeout' | 'auth_failed';

/**
 * WebSocket client configuration
 */
export interface WSClientConfig {
	/** WebSocket server URL */
	url: string;

	/** Auto-reconnect on disconnect */
	autoReconnect: boolean;

	/** Maximum reconnection attempts (0 = infinite) */
	maxReconnectAttempts: number;

	/** Initial reconnect delay in ms */
	reconnectDelay: number;

	/** Maximum reconnect delay in ms */
	maxReconnectDelay: number;

	/** Reconnect delay multiplier (exponential backoff) */
	reconnectDelayMultiplier: number;

	/** Heartbeat interval in ms */
	heartbeatInterval: number;

	/** Heartbeat timeout in ms */
	heartbeatTimeout: number;

	/** Connection timeout in ms */
	connectionTimeout: number;

	/** Debug logging */
	debug: boolean;
}

/**
 * Default WebSocket client configuration
 */
export const DEFAULT_WS_CONFIG: WSClientConfig = {
	url: 'ws://localhost:3000/ws',
	autoReconnect: true,
	maxReconnectAttempts: 10,
	reconnectDelay: 1000,
	maxReconnectDelay: 30000,
	reconnectDelayMultiplier: 1.5,
	heartbeatInterval: 30000,
	heartbeatTimeout: 10000,
	connectionTimeout: 10000,
	debug: false
};

/**
 * Handler for a specific server message type
 */
export type MessageHandler<T extends ServerMessage['type']> = (
	message: Extract<ServerMessage, { type: T }>
) => void;

/**
 * Map of message type to handler
 */
export type MessageHandlerMap = {
	[K in ServerMessage['type']]?: MessageHandler<K>;
};

/**
 * Unsubscribe function returned when registering a handler
 */
export type Unsubscribe = () => void;

/**
 * WebSocket client state
 */
export interface WSClientState {
	/** Current connection status */
	status: ConnectionStatus;

	/** Reason for last disconnect */
	lastDisconnectReason?: DisconnectReason;

	/** Number of reconnect attempts */
	reconnectAttempts: number;

	/** Whether the client is authenticated */
	isAuthenticated: boolean;

	/** Current user ID (if authenticated) */
	userId?: string;

	/** Last error message */
	lastError?: string;

	/** Time of last successful message */
	lastMessageTime?: number;
}

/**
 * Initial WebSocket client state
 */
export const INITIAL_WS_STATE: WSClientState = {
	status: 'disconnected',
	reconnectAttempts: 0,
	isAuthenticated: false
};

/**
 * Event emitted by the WebSocket client
 */
export type WSEvent =
	| { type: 'connected' }
	| { type: 'disconnected'; reason: DisconnectReason }
	| { type: 'reconnecting'; attempt: number }
	| { type: 'authenticated'; userId: string }
	| { type: 'auth_failed'; error: string }
	| { type: 'error'; error: string }
	| { type: 'message'; message: ServerMessage };

/**
 * Listener for WebSocket events
 */
export type WSEventListener = (event: WSEvent) => void;

/**
 * Pending message waiting for response
 */
export interface PendingMessage {
	message: ClientMessage;
	resolve: (response: ServerMessage) => void;
	reject: (error: Error) => void;
	timeout: ReturnType<typeof setTimeout>;
}
