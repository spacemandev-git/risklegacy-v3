/**
 * Board Rendering Module
 *
 * This module provides the complete board rendering system for Risk Legacy,
 * including territory interactions, troop displays, and markers.
 *
 * @module pixi/board
 */

// Main board renderer
export { BoardRenderer, createBoardRenderer } from './BoardRenderer.js';

// Individual layers
export { TerritoryLayer } from './TerritoryLayer.js';
export { TroopRenderer } from './TroopRenderer.js';
export { MarkerRenderer } from './MarkerRenderer.js';

// Territory positions and configuration
export {
	TERRITORY_POSITIONS,
	TERRITORY_CONFIG_MAP,
	getTerritoryConfig,
	DEFAULT_HIT_RADIUS
} from './territory-positions.js';

// Types
export type {
	TerritoryEvent,
	TerritoryEventCallback,
	HighlightMode,
	BoardPosition,
	TerritoryConfig,
	TerritoryRenderState,
	BoardRenderState,
	PlayerRenderInfo,
	BoardRendererConfig
} from './types.js';
