/**
 * AI Client - WebSocket Connection Manager
 *
 * Handles connection to the Risk Legacy server,
 * authentication, and message routing.
 */

import WebSocket from 'ws';
import type {
	PlayerView,
	SpectatorView,
	GameAction
} from '@risklegacy/shared';

interface WSMessage {
	type: string;
	payload: Record<string, unknown>;
}

export interface AIClientConfig {
	serverUrl: string;
	username: string;
	password: string;
	autoReconnect?: boolean;
	reconnectInterval?: number;
	maxReconnectAttempts?: number;
	heartbeatInterval?: number;
	debug?: boolean;
}

export interface AIClientEvents {
	onConnect?: () => void;
	onDisconnect?: (reason: string) => void;
	onError?: (error: Error) => void;
	onAuthenticated?: (userId: string) => void;
	onGameState?: (view: PlayerView | SpectatorView, isSpectator: boolean) => void;
	onTurnStart?: (playerId: string, turnNumber: number) => void;
	onActionResult?: (success: boolean, error?: string) => void;
	onGameEnd?: (winnerId: string) => void;
	onMessage?: (message: WSMessage) => void;
}

export class AIClient {
	private config: Required<AIClientConfig>;
	private events: AIClientEvents;
	private ws: WebSocket | null = null;
	private authToken: string | null = null;
	private userId: string | null = null;
	private reconnectAttempts = 0;
	private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
	private isAuthenticated = false;
	private currentGameId: string | null = null;

	constructor(config: AIClientConfig, events: AIClientEvents = {}) {
		this.config = {
			serverUrl: config.serverUrl,
			username: config.username,
			password: config.password,
			autoReconnect: config.autoReconnect ?? true,
			reconnectInterval: config.reconnectInterval ?? 5000,
			maxReconnectAttempts: config.maxReconnectAttempts ?? 10,
			heartbeatInterval: config.heartbeatInterval ?? 30000,
			debug: config.debug ?? false
		};
		this.events = events;
	}

	/**
	 * Connect to the server
	 */
	async connect(): Promise<void> {
		return new Promise((resolve, reject) => {
			try {
				this.log('Connecting to', this.config.serverUrl);

				this.ws = new WebSocket(this.config.serverUrl);

				this.ws.on('open', () => {
					this.log('Connected');
					this.reconnectAttempts = 0;
					this.startHeartbeat();
					this.events.onConnect?.();
					this.authenticate().then(resolve).catch(reject);
				});

				this.ws.on('message', (data) => {
					try {
						const message = JSON.parse(data.toString()) as WSMessage;
						this.handleMessage(message);
					} catch (err) {
						this.log('Failed to parse message:', err);
					}
				});

				this.ws.on('close', (code, reason) => {
					this.log('Disconnected:', code, reason.toString());
					this.stopHeartbeat();
					this.isAuthenticated = false;
					this.events.onDisconnect?.(reason.toString() || `Code: ${code}`);

					if (this.config.autoReconnect && this.reconnectAttempts < this.config.maxReconnectAttempts) {
						this.scheduleReconnect();
					}
				});

				this.ws.on('error', (error) => {
					this.log('WebSocket error:', error);
					this.events.onError?.(error);
					reject(error);
				});
			} catch (error) {
				reject(error);
			}
		});
	}

	/**
	 * Disconnect from the server
	 */
	disconnect(): void {
		this.config.autoReconnect = false;
		this.stopHeartbeat();
		if (this.ws) {
			this.ws.close();
			this.ws = null;
		}
	}

	/**
	 * Authenticate with the server
	 */
	private async authenticate(): Promise<void> {
		this.log('Authenticating as', this.config.username);

		// First, try to login via HTTP to get a token
		try {
			const response = await fetch(`${this.config.serverUrl.replace('ws', 'http').replace('/ws', '')}/api/auth/login`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: this.config.username,
					password: this.config.password
				})
			});

			if (!response.ok) {
				// Try to register if login fails
				const registerResponse = await fetch(`${this.config.serverUrl.replace('ws', 'http').replace('/ws', '')}/api/auth/register`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						username: this.config.username,
						password: this.config.password
					})
				});

				if (!registerResponse.ok) {
					throw new Error('Failed to authenticate');
				}

				const data = await registerResponse.json() as { token: string; user: { id: string } };
				this.authToken = data.token;
				this.userId = data.user.id;
			} else {
				const data = await response.json() as { token: string; user: { id: string } };
				this.authToken = data.token;
				this.userId = data.user.id;
			}

			// Send auth message over WebSocket
			this.send('AUTH', { token: this.authToken });
			this.isAuthenticated = true;
			this.events.onAuthenticated?.(this.userId!);
			this.log('Authenticated as', this.userId);
		} catch (error) {
			this.log('Authentication failed:', error);
			throw error;
		}
	}

	/**
	 * Send a message to the server
	 */
	send(type: string, payload: Record<string, unknown> = {}): void {
		if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
			this.log('Cannot send - not connected');
			return;
		}

		const message = { type, payload };
		this.ws.send(JSON.stringify(message));
		this.log('Sent:', type);
	}

	/**
	 * Handle incoming messages
	 */
	private handleMessage(message: WSMessage): void {
		this.log('Received:', message.type);
		this.events.onMessage?.(message);

		const payload = message.payload as Record<string, unknown>;
		switch (message.type) {
			case 'PONG':
				// Heartbeat response
				break;

			case 'GAME_STATE':
				this.events.onGameState?.(
					payload.view as PlayerView | SpectatorView,
					payload.isSpectator as boolean
				);
				break;

			case 'TURN_CHANGED':
				this.events.onTurnStart?.(
					payload.playerId as string,
					payload.turnNumber as number
				);
				break;

			case 'ACTION_RESULT':
				this.events.onActionResult?.(
					payload.success as boolean,
					payload.error as string | undefined
				);
				break;

			case 'GAME_ENDED':
				this.events.onGameEnd?.(payload.winnerId as string);
				break;

			case 'ERROR':
				this.events.onError?.(new Error(payload.message as string));
				break;
		}
	}

	/**
	 * Join a lobby
	 */
	joinLobby(lobbyId: string): void {
		this.send('JOIN_LOBBY', { lobbyId });
	}

	/**
	 * Create a lobby
	 */
	createLobby(name: string, maxPlayers: number = 5): void {
		this.send('CREATE_LOBBY', { name, maxPlayers });
	}

	/**
	 * Set ready status in lobby
	 */
	setReady(ready: boolean): void {
		this.send('SET_READY', { ready });
	}

	/**
	 * Join a game
	 */
	joinGame(gameId: string): void {
		this.currentGameId = gameId;
		this.send('JOIN_GAME', { gameId });
	}

	/**
	 * Request current game state
	 */
	requestState(): void {
		this.send('REQUEST_STATE', {});
	}

	/**
	 * Send a game action
	 */
	sendAction(action: GameAction): void {
		this.send('GAME_ACTION', { action });
	}

	/**
	 * Leave current game
	 */
	leaveGame(): void {
		if (this.currentGameId) {
			this.send('LEAVE_GAME', { gameId: this.currentGameId });
			this.currentGameId = null;
		}
	}

	/**
	 * Start heartbeat
	 */
	private startHeartbeat(): void {
		this.stopHeartbeat();
		this.heartbeatTimer = setInterval(() => {
			this.send('PING', {});
		}, this.config.heartbeatInterval);
	}

	/**
	 * Stop heartbeat
	 */
	private stopHeartbeat(): void {
		if (this.heartbeatTimer) {
			clearInterval(this.heartbeatTimer);
			this.heartbeatTimer = null;
		}
	}

	/**
	 * Schedule reconnection
	 */
	private scheduleReconnect(): void {
		this.reconnectAttempts++;
		const delay = this.config.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1);
		this.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

		setTimeout(() => {
			this.connect().catch((err) => {
				this.log('Reconnection failed:', err);
			});
		}, delay);
	}

	/**
	 * Debug logging
	 */
	private log(...args: unknown[]): void {
		if (this.config.debug) {
			console.log('[AIClient]', ...args);
		}
	}

	/**
	 * Getters
	 */
	get connected(): boolean {
		return this.ws?.readyState === WebSocket.OPEN;
	}

	get authenticated(): boolean {
		return this.isAuthenticated;
	}

	get playerId(): string | null {
		return this.userId;
	}

	get gameId(): string | null {
		return this.currentGameId;
	}
}
