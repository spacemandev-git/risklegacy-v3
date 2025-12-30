/**
 * PixiJS Integration Module
 *
 * This module provides PixiJS 8 integration for the Risk Legacy client,
 * including application setup, viewport controls, asset loading, and board rendering.
 *
 * @module pixi
 */

// Application setup
export { createPixiApp, destroyPixiApp, resizePixiApp, type PixiSetupOptions } from './setup.js';

// Viewport controls
export { Viewport, createViewport, type ViewportOptions } from './viewport.js';

// Asset loading
export {
	initAssets,
	loadGameAssets,
	loadTexture,
	getAsset,
	isAssetLoaded,
	unloadAsset,
	unloadAllGameAssets,
	createBoardSprite,
	backgroundLoadAssets,
	ASSET_ALIASES,
	type LoadingProgress,
	type GameAssets,
	type ProgressCallback
} from './assets.js';

// Board rendering
export {
	BoardRenderer,
	createBoardRenderer,
	TerritoryLayer,
	TroopRenderer,
	MarkerRenderer,
	TERRITORY_POSITIONS,
	TERRITORY_CONFIG_MAP,
	getTerritoryConfig,
	DEFAULT_HIT_RADIUS,
	type TerritoryEvent,
	type TerritoryEventCallback,
	type HighlightMode,
	type BoardPosition,
	type TerritoryConfig,
	type TerritoryRenderState,
	type BoardRenderState,
	type PlayerRenderInfo,
	type BoardRendererConfig
} from './board/index.js';

// Effects and animations
export {
	DiceAnimation,
	createDiceAnimation,
	DICE_SIZE,
	DICE_SPACING,
	type DiceType,
	type DiceAnimationOptions
} from './effects/index.js';
