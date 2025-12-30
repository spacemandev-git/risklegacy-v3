/**
 * Lobby Store
 *
 * Manages lobby state using Svelte 5 runes.
 * Handles lobby listing, joining, chat, and ready state.
 */

import { ws, onLobbyEvents, onLobbyList, onError } from '$lib/ws/index.js';
import type {
	LobbyState,
	LobbySummary,
	LobbySettings,
	ChatMessage,
	CampaignId
} from '@risklegacy/shared';

/**
 * Lobby store state
 */
interface LobbyStoreState {
	// Lobby list
	lobbies: LobbySummary[];
	isLoadingLobbies: boolean;

	// Current lobby
	currentLobby: LobbyState | null;
	isJoiningLobby: boolean;
	isCreatingLobby: boolean;
	isInLobby: boolean;

	// Chat
	chatMessages: ChatMessage[];

	// Error state
	error: string | null;
}

/**
 * Create lobby request
 */
interface CreateLobbyOptions {
	campaignId: CampaignId;
	settings: LobbySettings;
}

/**
 * Create the lobby store
 */
function createLobbyStore() {
	let _state = $state<LobbyStoreState>({
		lobbies: [],
		isLoadingLobbies: false,
		currentLobby: null,
		isJoiningLobby: false,
		isCreatingLobby: false,
		isInLobby: false,
		chatMessages: [],
		error: null
	});

	// Subscribe to lobby events
	onLobbyList((lobbies) => {
		_state.lobbies = [...lobbies];
		_state.isLoadingLobbies = false;
	});

	onLobbyEvents({
		onUpdated: (lobby) => {
			_state.currentLobby = lobby;
			_state.isJoiningLobby = false;
		},
		onPlayerJoined: (data) => {
			// Add system message for player join
			const message: ChatMessage = {
				id: `system-${Date.now()}`,
				playerId: 'system',
				username: 'System',
				message: `${data.username} joined${data.isSpectator ? ' as spectator' : ''}`,
				timestamp: new Date(),
				isSystem: true
			};
			_state.chatMessages = [..._state.chatMessages, message];
		},
		onPlayerLeft: (data) => {
			const message: ChatMessage = {
				id: `system-${Date.now()}`,
				playerId: 'system',
				username: 'System',
				message: `${data.username} ${data.reason === 'kicked' ? 'was kicked' : 'left'}`,
				timestamp: new Date(),
				isSystem: true
			};
			_state.chatMessages = [..._state.chatMessages, message];
		},
		onPlayerReady: (data) => {
			// Update player ready state in current lobby
			if (_state.currentLobby) {
				const players = _state.currentLobby.players.map((p) =>
					p.id === data.playerId ? { ...p, isReady: data.ready } : p
				);
				_state.currentLobby = { ..._state.currentLobby, players };
			}
		},
		onChat: (message) => {
			_state.chatMessages = [..._state.chatMessages, message].slice(-100); // Keep last 100 messages
		},
		onGameStarting: (data) => {
			const message: ChatMessage = {
				id: `system-${Date.now()}`,
				playerId: 'system',
				username: 'System',
				message: `Game starting in ${data.countdown} seconds...`,
				timestamp: new Date(),
				isSystem: true
			};
			_state.chatMessages = [..._state.chatMessages, message];
		}
	});

	// Handle lobby created
	ws.on('LOBBY_CREATED', (msg) => {
		_state.currentLobby = msg.payload.lobby;
		_state.isCreatingLobby = false;
		_state.isInLobby = true;
		_state.chatMessages = [];
	});

	// Handle errors
	onError((error) => {
		_state.error = error.message;
		_state.isJoiningLobby = false;
		_state.isCreatingLobby = false;
		_state.isLoadingLobbies = false;
	});

	/**
	 * Fetch list of available lobbies
	 */
	function fetchLobbies(campaignId?: CampaignId): void {
		_state.isLoadingLobbies = true;
		_state.error = null;
		ws.send('LIST_LOBBIES', { campaignId });
	}

	/**
	 * Create a new lobby
	 */
	function createLobby(options: CreateLobbyOptions): void {
		_state.isCreatingLobby = true;
		_state.error = null;
		ws.send('CREATE_LOBBY', options);
	}

	/**
	 * Join an existing lobby
	 */
	function joinLobby(lobbyId: string): void {
		_state.isJoiningLobby = true;
		_state.error = null;
		ws.send('JOIN_LOBBY', { lobbyId });
	}

	/**
	 * Join a lobby as spectator
	 */
	function joinAsSpectator(lobbyId: string): void {
		_state.isJoiningLobby = true;
		_state.error = null;
		ws.send('JOIN_AS_SPECTATOR', { lobbyId });
	}

	/**
	 * Leave the current lobby
	 */
	function leaveLobby(): void {
		ws.send('LEAVE_LOBBY', {});
		_state.currentLobby = null;
		_state.isInLobby = false;
		_state.chatMessages = [];
	}

	/**
	 * Set ready state
	 */
	function setReady(ready: boolean): void {
		ws.send('SET_READY', { ready });
	}

	/**
	 * Send chat message
	 */
	function sendChat(message: string): void {
		if (message.trim()) {
			ws.send('SEND_CHAT', { message: message.trim() });
		}
	}

	/**
	 * Kick a player (host only)
	 */
	function kickPlayer(playerId: string): void {
		ws.send('KICK_PLAYER', { playerId });
	}

	/**
	 * Update lobby settings (host only)
	 */
	function updateSettings(settings: Partial<LobbySettings>): void {
		ws.send('UPDATE_LOBBY_SETTINGS', { settings });
	}

	/**
	 * Start the game (host only)
	 */
	function startGame(): void {
		ws.send('START_GAME', {});
	}

	/**
	 * Clear error state
	 */
	function clearError(): void {
		_state.error = null;
	}

	return {
		// State getters
		get state() {
			return _state;
		},
		get lobbies() {
			return _state.lobbies;
		},
		get currentLobby() {
			return _state.currentLobby;
		},
		get isInLobby() {
			return _state.isInLobby;
		},
		get chatMessages() {
			return _state.chatMessages;
		},
		get isLoadingLobbies() {
			return _state.isLoadingLobbies;
		},
		get isJoiningLobby() {
			return _state.isJoiningLobby;
		},
		get isCreatingLobby() {
			return _state.isCreatingLobby;
		},
		get error() {
			return _state.error;
		},

		// Actions
		fetchLobbies,
		createLobby,
		joinLobby,
		joinAsSpectator,
		leaveLobby,
		setReady,
		sendChat,
		kickPlayer,
		updateSettings,
		startGame,
		clearError
	};
}

// Export singleton store
export const lobby = createLobbyStore();

/**
 * Hook for using lobby in components
 */
export function useLobby() {
	return lobby;
}
