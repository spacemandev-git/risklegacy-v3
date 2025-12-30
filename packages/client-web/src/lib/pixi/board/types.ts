/**
 * Types for board rendering
 */

import type { TerritoryId, PlayerId, City, Scar } from '@risklegacy/shared';

// =============================================================================
// Territory Events
// =============================================================================

/**
 * Events emitted by territory interactions
 */
export type TerritoryEvent =
	| { type: 'hover'; territoryId: TerritoryId | null }
	| { type: 'click'; territoryId: TerritoryId }
	| { type: 'rightclick'; territoryId: TerritoryId };

/**
 * Callback for territory events
 */
export type TerritoryEventCallback = (event: TerritoryEvent) => void;

// =============================================================================
// Highlight Modes
// =============================================================================

/**
 * Visual highlight modes for territories
 */
export type HighlightMode =
	| 'none'
	| 'hover'
	| 'selected'
	| 'valid-target'
	| 'attack-source'
	| 'maneuver-target';

// =============================================================================
// Territory Data
// =============================================================================

/**
 * Position on the board (in world coordinates)
 */
export interface BoardPosition {
	x: number;
	y: number;
}

/**
 * Territory configuration with position data
 */
export interface TerritoryConfig {
	id: TerritoryId;
	name: string;
	continent: string;
	position: BoardPosition;
	/** Hit area radius for click detection */
	hitRadius: number;
	/** Adjacent territory IDs */
	adjacentTo: TerritoryId[];
}

/**
 * Runtime territory state for rendering
 */
export interface TerritoryRenderState {
	id: TerritoryId;
	ownerId: PlayerId | null;
	ownerColor: string | null;
	troops: number;
	city?: City;
	scar?: Scar;
	hq?: {
		playerId: PlayerId;
		isStartingHq: boolean;
	};
	highlightMode: HighlightMode;
}

// =============================================================================
// Board State
// =============================================================================

/**
 * Complete board state for rendering
 */
export interface BoardRenderState {
	territories: Map<TerritoryId, TerritoryRenderState>;
}

/**
 * Player info for rendering
 */
export interface PlayerRenderInfo {
	playerId: PlayerId;
	color: string;
	factionId?: string;
}

// =============================================================================
// Layer Configuration
// =============================================================================

/**
 * Configuration for the board renderer
 */
export interface BoardRendererConfig {
	/** Whether to enable debug visualization */
	debug?: boolean;
	/** Territory click handler */
	onTerritoryEvent?: TerritoryEventCallback;
}
