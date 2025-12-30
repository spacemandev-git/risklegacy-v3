/**
 * Authentication Store
 *
 * Manages user authentication state using Svelte 5 runes.
 * Handles login, registration, JWT storage, and auth persistence.
 */

import { ws } from '$lib/ws/index.js';
import { STORAGE_AUTH_TOKEN } from '$lib/constants.js';
import type { User } from '@risklegacy/shared';

/**
 * Authentication state
 */
interface AuthState {
	isAuthenticated: boolean;
	isLoading: boolean;
	user: User | null;
	token: string | null;
	error: string | null;
}

/**
 * Login credentials
 */
interface LoginCredentials {
	email: string;
	password: string;
}

/**
 * Registration data
 */
interface RegisterData {
	email: string;
	username: string;
	password: string;
}

/**
 * Create the authentication store
 */
function createAuthStore() {
	// Initialize state with $state rune
	let _state = $state<AuthState>({
		isAuthenticated: false,
		isLoading: false,
		user: null,
		token: null,
		error: null
	});

	/**
	 * Initialize auth from stored token
	 */
	async function initialize(): Promise<void> {
		if (typeof window === 'undefined') return;

		const storedToken = localStorage.getItem(STORAGE_AUTH_TOKEN);
		if (!storedToken) {
			return;
		}

		_state.token = storedToken;

		// Try to authenticate with stored token
		if (ws.isConnected) {
			await authenticateWithToken(storedToken);
		} else {
			// Wait for connection, then authenticate
			const unsub = ws.onEvent((event: import('$lib/ws/types.js').WSEvent) => {
				if (event.type === 'connected' && _state.token) {
					unsub();
					authenticateWithToken(_state.token);
				}
			});
		}
	}

	/**
	 * Authenticate with a JWT token via WebSocket
	 */
	async function authenticateWithToken(token: string): Promise<void> {
		_state.isLoading = true;
		_state.error = null;

		try {
			await ws.authenticate(token);
			// WebSocket store will update with auth state
			_state.isAuthenticated = true;
			_state.token = token;

			// Store token for persistence
			if (typeof window !== 'undefined') {
				localStorage.setItem(STORAGE_AUTH_TOKEN, token);
			}
		} catch (error) {
			_state.error = error instanceof Error ? error.message : 'Authentication failed';
			_state.isAuthenticated = false;
			clearStoredToken();
		} finally {
			_state.isLoading = false;
		}
	}

	/**
	 * Login with email and password
	 */
	async function login(credentials: LoginCredentials): Promise<boolean> {
		_state.isLoading = true;
		_state.error = null;

		try {
			// Send login request via HTTP (server has REST endpoint for auth)
			const response = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(credentials)
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.message || 'Login failed');
			}

			const data = await response.json();

			// Store token and authenticate WebSocket
			_state.token = data.token;
			_state.user = data.user;

			if (typeof window !== 'undefined') {
				localStorage.setItem(STORAGE_AUTH_TOKEN, data.token);
			}

			// Connect WebSocket with token
			ws.connect(data.token);

			_state.isAuthenticated = true;
			return true;
		} catch (error) {
			_state.error = error instanceof Error ? error.message : 'Login failed';
			return false;
		} finally {
			_state.isLoading = false;
		}
	}

	/**
	 * Login directly via WebSocket (for servers without REST endpoint)
	 * @deprecated Use login() with REST API instead
	 */
	async function loginViaWS(_credentials: LoginCredentials): Promise<boolean> {
		_state.isLoading = true;
		_state.error = null;

		try {
			// Ensure WebSocket is connected
			if (!ws.isConnected) {
				ws.connect();
				// Wait for connection
				await new Promise<void>((resolve, reject) => {
					const timeout = setTimeout(() => reject(new Error('Connection timeout')), 10000);
					const unsub = ws.onEvent((event: import('$lib/ws/types.js').WSEvent) => {
						if (event.type === 'connected') {
							clearTimeout(timeout);
							unsub();
							resolve();
						} else if (event.type === 'error') {
							clearTimeout(timeout);
							unsub();
							reject(new Error(event.error));
						}
					});
				});
			}

			// The server handles auth via REST for now, but we can add WS auth later
			// For now, throw an error indicating to use REST
			throw new Error('Direct WebSocket login not implemented. Use REST API.');
		} catch (error) {
			_state.error = error instanceof Error ? error.message : 'Login failed';
			return false;
		} finally {
			_state.isLoading = false;
		}
	}

	/**
	 * Register a new account
	 */
	async function register(data: RegisterData): Promise<boolean> {
		_state.isLoading = true;
		_state.error = null;

		try {
			const response = await fetch('/api/auth/register', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(data)
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.message || 'Registration failed');
			}

			const result = await response.json();

			// Auto-login after successful registration
			_state.token = result.token;
			_state.user = result.user;

			if (typeof window !== 'undefined') {
				localStorage.setItem(STORAGE_AUTH_TOKEN, result.token);
			}

			ws.connect(result.token);
			_state.isAuthenticated = true;

			return true;
		} catch (error) {
			_state.error = error instanceof Error ? error.message : 'Registration failed';
			return false;
		} finally {
			_state.isLoading = false;
		}
	}

	/**
	 * Logout the current user
	 */
	function logout(): void {
		clearStoredToken();
		ws.disconnect();

		_state = {
			isAuthenticated: false,
			isLoading: false,
			user: null,
			token: null,
			error: null
		};
	}

	/**
	 * Clear the stored token
	 */
	function clearStoredToken(): void {
		if (typeof window !== 'undefined') {
			localStorage.removeItem(STORAGE_AUTH_TOKEN);
		}
		_state.token = null;
	}

	/**
	 * Clear any error state
	 */
	function clearError(): void {
		_state.error = null;
	}

	// Sync with WebSocket auth state
	ws.onEvent((event: import('$lib/ws/types.js').WSEvent) => {
		if (event.type === 'authenticated') {
			_state.isAuthenticated = true;
		} else if (event.type === 'auth_failed') {
			_state.isAuthenticated = false;
			_state.error = event.error;
		} else if (event.type === 'disconnected') {
			// Keep authenticated state on temporary disconnects
			// The token is still valid
		}
	});

	return {
		// State getters
		get state() {
			return _state;
		},
		get isAuthenticated() {
			return _state.isAuthenticated;
		},
		get isLoading() {
			return _state.isLoading;
		},
		get user() {
			return _state.user;
		},
		get error() {
			return _state.error;
		},
		get token() {
			return _state.token;
		},

		// Actions
		initialize,
		login,
		loginViaWS,
		register,
		logout,
		clearError
	};
}

// Export singleton auth store
export const auth = createAuthStore();

/**
 * Hook for using auth in components
 */
export function useAuth() {
	return auth;
}
