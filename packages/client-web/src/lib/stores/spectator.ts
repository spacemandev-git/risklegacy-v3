/**
 * Spectator Store
 *
 * Additional functionality for spectator mode.
 * Provides spectator-specific features like following players,
 * viewing different perspectives, and chat moderation.
 */

import { game } from './game.js';
import type { PlayerId } from '@risklegacy/shared';

/**
 * Spectator store state
 */
interface SpectatorStoreState {
	// Following a specific player
	followingPlayerId: PlayerId | null;

	// Spectator settings
	showAllInfo: boolean; // Show all player info (cards, etc.)
	autoFollowCurrentPlayer: boolean;
	showChatOverlay: boolean;

	// View settings
	highlightMode: 'none' | 'current-player' | 'selected-player' | 'territories';
}

/**
 * Create spectator store
 */
function createSpectatorStore() {
	let _state = $state<SpectatorStoreState>({
		followingPlayerId: null,
		showAllInfo: false,
		autoFollowCurrentPlayer: true,
		showChatOverlay: true,
		highlightMode: 'current-player'
	});

	// Auto-follow current player when their turn starts
	$effect(() => {
		if (_state.autoFollowCurrentPlayer && game.currentPlayerId) {
			_state.followingPlayerId = game.currentPlayerId;
		}
	});

	/**
	 * Follow a specific player
	 */
	function followPlayer(playerId: PlayerId | null) {
		_state.followingPlayerId = playerId;
		_state.autoFollowCurrentPlayer = playerId === null;
	}

	/**
	 * Toggle auto-follow current player
	 */
	function toggleAutoFollow() {
		_state.autoFollowCurrentPlayer = !_state.autoFollowCurrentPlayer;
		if (_state.autoFollowCurrentPlayer && game.currentPlayerId) {
			_state.followingPlayerId = game.currentPlayerId;
		}
	}

	/**
	 * Toggle show all info
	 */
	function toggleShowAllInfo() {
		_state.showAllInfo = !_state.showAllInfo;
	}

	/**
	 * Toggle chat overlay
	 */
	function toggleChatOverlay() {
		_state.showChatOverlay = !_state.showChatOverlay;
	}

	/**
	 * Set highlight mode
	 */
	function setHighlightMode(mode: SpectatorStoreState['highlightMode']) {
		_state.highlightMode = mode;
	}

	return {
		// State getters
		get state() {
			return _state;
		},
		get followingPlayerId() {
			return _state.followingPlayerId;
		},
		get showAllInfo() {
			return _state.showAllInfo;
		},
		get autoFollowCurrentPlayer() {
			return _state.autoFollowCurrentPlayer;
		},
		get showChatOverlay() {
			return _state.showChatOverlay;
		},
		get highlightMode() {
			return _state.highlightMode;
		},

		// Derived state
		get followingPlayer() {
			if (!_state.followingPlayerId) return null;
			return game.allPlayers.find((p) => p.playerId === _state.followingPlayerId) || null;
		},

		// Actions
		followPlayer,
		toggleAutoFollow,
		toggleShowAllInfo,
		toggleChatOverlay,
		setHighlightMode
	};
}

// Export singleton store
export const spectator = createSpectatorStore();

/**
 * Hook for using spectator features
 */
export function useSpectator() {
	return spectator;
}
