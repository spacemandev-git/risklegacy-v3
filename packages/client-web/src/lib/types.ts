/**
 * Client-specific type definitions
 * Re-exports shared types and adds UI-specific types
 */

// Re-export everything from shared package
export type * from '@risklegacy/shared';

// UI-specific types

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface Toast {
	id: string;
	type: 'success' | 'error' | 'warning' | 'info';
	message: string;
	duration?: number;
}

export interface UserPreferences {
	soundEnabled: boolean;
	musicEnabled: boolean;
	showTutorialHints: boolean;
	autoEndTurn: boolean;
	confirmAttacks: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
	soundEnabled: true,
	musicEnabled: true,
	showTutorialHints: true,
	autoEndTurn: false,
	confirmAttacks: true
};

// Viewport state for PixiJS canvas
export interface ViewportState {
	x: number;
	y: number;
	scale: number;
	isDragging: boolean;
}

// Territory selection state
export interface TerritorySelection {
	selectedId: string | null;
	hoveredId: string | null;
	validTargets: string[];
	highlightMode: 'none' | 'attack' | 'maneuver' | 'recruit';
}

// Combat UI state
export interface CombatUIState {
	isOpen: boolean;
	attackerId: string | null;
	defenderId: string | null;
	attackerDice: number[];
	defenderDice: number[];
	phase: 'selecting' | 'rolling' | 'resolving' | 'complete';
}

// Lobby list item (simplified for list view)
export interface LobbyListItem {
	id: string;
	name: string;
	hostName: string;
	playerCount: number;
	maxPlayers: number;
	campaignName: string | null;
	isPasswordProtected: boolean;
	status: 'waiting' | 'starting' | 'in_game';
}

// Chat message for UI
export interface ChatMessage {
	id: string;
	userId: string;
	username: string;
	message: string;
	timestamp: Date;
	type: 'chat' | 'system' | 'action';
}
