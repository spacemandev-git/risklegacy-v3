/**
 * WebSocket Client
 *
 * Manages WebSocket connection to the Risk Legacy server with:
 * - Automatic reconnection with exponential backoff
 * - Heartbeat/ping-pong for connection health
 * - Typed message sending and handling
 * - Authentication flow
 */

import {
	createClientMessage,
	isServerMessage,
	type ClientMessage,
	type ServerMessage
} from '@risklegacy/shared';

import {
	type WSClientConfig,
	type WSClientState,
	type ConnectionStatus,
	type DisconnectReason,
	type MessageHandler,
	type Unsubscribe,
	type WSEventListener,
	type PendingMessage,
	DEFAULT_WS_CONFIG,
	INITIAL_WS_STATE
} from './types.js';

/**
 * WebSocket client for Risk Legacy server communication
 */
export class WSClient {
	private config: WSClientConfig;
	private ws: WebSocket | null = null;
	private state: WSClientState = { ...INITIAL_WS_STATE };

	// Handler registry
	private handlers: Map<string, Set<MessageHandler<never>>> = new Map();
	private eventListeners: Set<WSEventListener> = new Set();

	// Pending requests waiting for responses
	private pendingMessages: Map<string, PendingMessage> = new Map();

	// Timers
	private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
	private heartbeatTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private connectionTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

	// Auth token
	private authToken: string | null = null;

	constructor(config: Partial<WSClientConfig> = {}) {
		this.config = { ...DEFAULT_WS_CONFIG, ...config };
	}

	/**
	 * Get current client state
	 */
	getState(): Readonly<WSClientState> {
		return { ...this.state };
	}

	/**
	 * Get current connection status
	 */
	getStatus(): ConnectionStatus {
		return this.state.status;
	}

	/**
	 * Check if connected
	 */
	isConnected(): boolean {
		return this.state.status === 'connected';
	}

	/**
	 * Check if authenticated
	 */
	isAuthenticated(): boolean {
		return this.state.isAuthenticated;
	}

	/**
	 * Connect to the WebSocket server
	 */
	connect(token?: string): void {
		if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
			this.log('Already connected or connecting');
			return;
		}

		if (token) {
			this.authToken = token;
		}

		this.updateState({ status: 'connecting' });
		this.log('Connecting to', this.config.url);

		try {
			this.ws = new WebSocket(this.config.url);
			this.setupWebSocketHandlers();
			this.startConnectionTimeout();
		} catch (error) {
			this.handleError('Connection failed', error);
		}
	}

	/**
	 * Disconnect from the server
	 */
	disconnect(): void {
		this.log('Disconnecting');
		this.cleanup('manual');
	}

	/**
	 * Send a message to the server
	 */
	send(type: ClientMessage['type'], payload: ClientMessage['payload']): void {
		const message = createClientMessage(type as 'AUTH', payload as { token: string });
		this.sendRaw(message as ClientMessage);
	}

	/**
	 * Send a raw message
	 */
	sendRaw(message: ClientMessage): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
			this.log('Cannot send message: not connected');
			return;
		}

		const data = JSON.stringify(message);
		this.ws.send(data);
		this.log('Sent:', message.type);
	}

	/**
	 * Send a message and wait for a specific response
	 */
	sendAndWait<T extends ServerMessage['type']>(
		message: ClientMessage,
		responseType: T,
		timeout: number = 10000
	): Promise<Extract<ServerMessage, { type: T }>> {
		return new Promise((resolve, reject) => {
			const pending: PendingMessage = {
				message,
				resolve: resolve as (response: ServerMessage) => void,
				reject,
				timeout: setTimeout(() => {
					this.pendingMessages.delete(message.messageId);
					reject(new Error(`Request timeout for ${message.type}`));
				}, timeout)
			};

			// Register to listen for the response
			const unsub = this.on(responseType, (response) => {
				clearTimeout(pending.timeout);
				this.pendingMessages.delete(message.messageId);
				unsub();
				resolve(response as Extract<ServerMessage, { type: T }>);
			});

			this.pendingMessages.set(message.messageId, pending);
			this.sendRaw(message);
		});
	}

	/**
	 * Register a handler for a specific message type
	 */
	on<T extends ServerMessage['type']>(type: T, handler: MessageHandler<T>): Unsubscribe {
		if (!this.handlers.has(type)) {
			this.handlers.set(type, new Set());
		}
		// Type cast is safe because we're storing by type key
		this.handlers.get(type)!.add(handler as unknown as MessageHandler<never>);

		return () => {
			const handlers = this.handlers.get(type);
			if (handlers) {
				handlers.delete(handler as unknown as MessageHandler<never>);
			}
		};
	}

	/**
	 * Register a handler for all events
	 */
	onEvent(listener: WSEventListener): Unsubscribe {
		this.eventListeners.add(listener);
		return () => this.eventListeners.delete(listener);
	}

	/**
	 * Authenticate with the server
	 */
	authenticate(token: string): Promise<void> {
		this.authToken = token;

		if (!this.isConnected()) {
			return Promise.reject(new Error('Not connected'));
		}

		return new Promise((resolve, reject) => {
			const timeout = setTimeout(() => {
				reject(new Error('Authentication timeout'));
			}, 10000);

			const unsubSuccess = this.on('AUTH_SUCCESS', (msg) => {
				clearTimeout(timeout);
				unsubError();
				this.updateState({
					isAuthenticated: true,
					userId: msg.payload.userId
				});
				this.emitEvent({ type: 'authenticated', userId: msg.payload.userId });
				resolve();
			});

			const unsubError = this.on('AUTH_ERROR', (msg) => {
				clearTimeout(timeout);
				unsubSuccess();
				this.updateState({
					isAuthenticated: false,
					lastError: msg.payload.message
				});
				this.emitEvent({ type: 'auth_failed', error: msg.payload.message });
				reject(new Error(msg.payload.message));
			});

			this.send('AUTH', { token });
		});
	}

	/**
	 * Update client configuration
	 */
	updateConfig(config: Partial<WSClientConfig>): void {
		this.config = { ...this.config, ...config };
	}

	// ==========================================================================
	// Private Methods
	// ==========================================================================

	private setupWebSocketHandlers(): void {
		if (!this.ws) return;

		this.ws.onopen = () => {
			this.log('Connected');
			this.clearConnectionTimeout();
			this.updateState({
				status: 'connected',
				reconnectAttempts: 0,
				lastDisconnectReason: undefined
			});
			this.emitEvent({ type: 'connected' });
			this.startHeartbeat();

			// Auto-authenticate if we have a token
			if (this.authToken) {
				this.authenticate(this.authToken).catch((err) => {
					this.log('Auto-auth failed:', err.message);
				});
			}
		};

		this.ws.onclose = (event) => {
			this.log('Disconnected:', event.code, event.reason);
			const reason: DisconnectReason = event.wasClean ? 'server_close' : 'error';
			this.handleDisconnect(reason);
		};

		this.ws.onerror = (event) => {
			this.log('WebSocket error:', event);
			this.handleError('WebSocket error', event);
		};

		this.ws.onmessage = (event) => {
			this.handleMessage(event.data);
		};
	}

	private handleMessage(data: string): void {
		try {
			const message = JSON.parse(data);

			if (!isServerMessage(message)) {
				this.log('Invalid message received:', message);
				return;
			}

			this.log('Received:', message.type);
			this.updateState({ lastMessageTime: Date.now() });

			// Handle pong for heartbeat
			if (message.type === 'PONG') {
				this.handlePong();
				return;
			}

			// Emit to event listeners
			this.emitEvent({ type: 'message', message });

			// Dispatch to type-specific handlers
			const handlers = this.handlers.get(message.type);
			if (handlers) {
				handlers.forEach((handler) => {
					try {
						handler(message as never);
					} catch (err) {
						this.log('Handler error:', err);
					}
				});
			}
		} catch (err) {
			this.log('Message parse error:', err);
		}
	}

	private handleDisconnect(reason: DisconnectReason): void {
		this.stopHeartbeat();
		this.ws = null;

		this.updateState({
			status: 'disconnected',
			lastDisconnectReason: reason,
			isAuthenticated: false,
			userId: undefined
		});

		this.emitEvent({ type: 'disconnected', reason });

		// Attempt reconnection if enabled
		if (this.config.autoReconnect && reason !== 'manual' && reason !== 'auth_failed') {
			this.scheduleReconnect();
		}
	}

	private handleError(context: string, error: unknown): void {
		const message = error instanceof Error ? error.message : String(error);
		this.log(`${context}:`, message);
		this.updateState({
			status: 'error',
			lastError: `${context}: ${message}`
		});
		this.emitEvent({ type: 'error', error: message });
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer) return;

		const attempts = this.state.reconnectAttempts;

		if (this.config.maxReconnectAttempts > 0 && attempts >= this.config.maxReconnectAttempts) {
			this.log('Max reconnect attempts reached');
			return;
		}

		// Calculate delay with exponential backoff
		const delay = Math.min(
			this.config.reconnectDelay * Math.pow(this.config.reconnectDelayMultiplier, attempts),
			this.config.maxReconnectDelay
		);

		this.log(`Reconnecting in ${delay}ms (attempt ${attempts + 1})`);
		this.updateState({
			status: 'reconnecting',
			reconnectAttempts: attempts + 1
		});
		this.emitEvent({ type: 'reconnecting', attempt: attempts + 1 });

		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			this.connect();
		}, delay);
	}

	private startHeartbeat(): void {
		this.stopHeartbeat();

		this.heartbeatTimer = setInterval(() => {
			if (this.isConnected()) {
				this.send('PING', {});
				this.startHeartbeatTimeout();
			}
		}, this.config.heartbeatInterval);
	}

	private stopHeartbeat(): void {
		if (this.heartbeatTimer) {
			clearInterval(this.heartbeatTimer);
			this.heartbeatTimer = null;
		}
		this.clearHeartbeatTimeout();
	}

	private startHeartbeatTimeout(): void {
		this.clearHeartbeatTimeout();

		this.heartbeatTimeoutTimer = setTimeout(() => {
			this.log('Heartbeat timeout - connection dead');
			this.handleDisconnect('timeout');
			this.ws?.close();
		}, this.config.heartbeatTimeout);
	}

	private clearHeartbeatTimeout(): void {
		if (this.heartbeatTimeoutTimer) {
			clearTimeout(this.heartbeatTimeoutTimer);
			this.heartbeatTimeoutTimer = null;
		}
	}

	private handlePong(): void {
		this.clearHeartbeatTimeout();
	}

	private startConnectionTimeout(): void {
		this.clearConnectionTimeout();

		this.connectionTimeoutTimer = setTimeout(() => {
			if (this.state.status === 'connecting') {
				this.log('Connection timeout');
				this.handleDisconnect('timeout');
				this.ws?.close();
			}
		}, this.config.connectionTimeout);
	}

	private clearConnectionTimeout(): void {
		if (this.connectionTimeoutTimer) {
			clearTimeout(this.connectionTimeoutTimer);
			this.connectionTimeoutTimer = null;
		}
	}

	private cleanup(reason: DisconnectReason): void {
		this.stopHeartbeat();
		this.clearConnectionTimeout();

		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}

		// Clear pending messages
		this.pendingMessages.forEach((pending) => {
			clearTimeout(pending.timeout);
			pending.reject(new Error('Connection closed'));
		});
		this.pendingMessages.clear();

		// Close WebSocket
		if (this.ws) {
			this.ws.onclose = null;
			this.ws.onerror = null;
			this.ws.onmessage = null;
			this.ws.onopen = null;

			if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
				this.ws.close(1000, 'Client disconnect');
			}
			this.ws = null;
		}

		this.updateState({
			status: 'disconnected',
			lastDisconnectReason: reason,
			isAuthenticated: false,
			userId: undefined,
			reconnectAttempts: 0
		});

		this.emitEvent({ type: 'disconnected', reason });
	}

	private updateState(update: Partial<WSClientState>): void {
		this.state = { ...this.state, ...update };
	}

	private emitEvent(event: import('./types.js').WSEvent): void {
		this.eventListeners.forEach((listener) => {
			try {
				listener(event);
			} catch (err) {
				this.log('Event listener error:', err);
			}
		});
	}

	private log(...args: unknown[]): void {
		if (this.config.debug) {
			console.log('[WS]', ...args);
		}
	}
}

// Singleton instance for easy access
let defaultClient: WSClient | null = null;

/**
 * Get the default WebSocket client instance
 */
export function getWSClient(): WSClient {
	if (!defaultClient) {
		defaultClient = new WSClient();
	}
	return defaultClient;
}

/**
 * Create a new WebSocket client with custom config
 */
export function createWSClient(config?: Partial<WSClientConfig>): WSClient {
	return new WSClient(config);
}
