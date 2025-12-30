/**
 * BoardRenderer - Main board rendering coordinator
 *
 * Manages all board rendering layers including:
 * - Background board image
 * - Territory overlays and interaction
 * - Troop count displays
 * - City, scar, and HQ markers
 */

import { Container, Sprite, type Application, type Ticker } from 'pixi.js';
import { TerritoryLayer } from './TerritoryLayer.js';
import { TroopRenderer } from './TroopRenderer.js';
import { MarkerRenderer } from './MarkerRenderer.js';
import { createBoardSprite } from '../assets.js';
import type {
	BoardRendererConfig,
	BoardRenderState,
	TerritoryRenderState,
	TerritoryEventCallback,
	HighlightMode,
	PlayerRenderInfo
} from './types.js';
import type { TerritoryId, PlayerId, TerritoryState } from '@risklegacy/shared';

/**
 * BoardRenderer coordinates all visual layers of the game board
 */
export class BoardRenderer {
	readonly container: Container;

	private app: Application;

	// Layers (in render order, bottom to top)
	private backgroundSprite: Sprite | null = null;
	private territoryLayer: TerritoryLayer;
	private troopRenderer: TroopRenderer;
	private markerRenderer: MarkerRenderer;

	// State tracking
	private currentState: BoardRenderState | null = null;
	private playerColors: Map<PlayerId, string> = new Map();
	private isInitialized = false;
	private isDestroyed = false;

	constructor(app: Application, config: BoardRendererConfig = {}) {
		this.app = app;

		// Create main container for all board elements
		this.container = new Container({ label: 'board-renderer' });

		// Create layers
		this.territoryLayer = new TerritoryLayer();
		this.troopRenderer = new TroopRenderer();
		this.markerRenderer = new MarkerRenderer();

		// Set up territory event handling
		if (config.onTerritoryEvent) {
			this.territoryLayer.setEventCallback(config.onTerritoryEvent);
		}
	}

	/**
	 * Initializes the board renderer by loading assets and setting up layers
	 */
	async initialize(): Promise<void> {
		if (this.isInitialized || this.isDestroyed) return;

		try {
			// Create and add background board sprite
			this.backgroundSprite = createBoardSprite();
			this.backgroundSprite.label = 'board-background';
			this.container.addChild(this.backgroundSprite);

			// Add layers in render order (bottom to top)
			this.container.addChild(this.territoryLayer.container);
			this.container.addChild(this.markerRenderer.container);
			this.container.addChild(this.troopRenderer.container);

			// Connect troop renderer to app ticker for animations
			this.troopRenderer.setTicker(this.app.ticker);

			this.isInitialized = true;
		} catch (error) {
			console.error('Failed to initialize BoardRenderer:', error);
			throw error;
		}
	}

	/**
	 * Sets the territory event callback
	 */
	setTerritoryEventCallback(callback: TerritoryEventCallback | null): void {
		this.territoryLayer.setEventCallback(callback);
	}

	/**
	 * Sets player color mappings for territory ownership display
	 */
	setPlayerColors(players: PlayerRenderInfo[]): void {
		this.playerColors.clear();
		for (const player of players) {
			this.playerColors.set(player.playerId, player.color);
		}
	}

	/**
	 * Converts game territory state to render state
	 */
	private convertToRenderState(
		territoryId: TerritoryId,
		state: TerritoryState
	): TerritoryRenderState {
		return {
			id: territoryId,
			ownerId: state.owner,
			ownerColor: state.owner ? (this.playerColors.get(state.owner) ?? null) : null,
			troops: state.troops,
			city: state.city,
			scar: state.scar,
			hq: state.hq
				? { playerId: state.hq.owner, isStartingHq: state.hq.isStartingHq }
				: undefined,
			highlightMode: 'none'
		};
	}

	/**
	 * Updates the board with new game state
	 */
	updateState(territories: Map<TerritoryId, TerritoryState>): void {
		if (!this.isInitialized || this.isDestroyed) return;

		// Convert to render states
		const renderStates = new Map<string, TerritoryRenderState>();
		for (const [territoryId, state] of territories) {
			// Preserve existing highlight mode if any
			const existingState = this.currentState?.territories.get(territoryId);
			const renderState = this.convertToRenderState(territoryId, state);
			if (existingState?.highlightMode && existingState.highlightMode !== 'none') {
				renderState.highlightMode = existingState.highlightMode;
			}
			renderStates.set(territoryId, renderState);
		}

		// Store current state
		this.currentState = { territories: renderStates };

		// Update all layers
		this.territoryLayer.updateStates(renderStates);
		this.troopRenderer.updateStates(renderStates);
		this.markerRenderer.updateStates(renderStates);
	}

	/**
	 * Updates a single territory's state
	 */
	updateTerritoryState(territoryId: TerritoryId, state: TerritoryState): void {
		if (!this.isInitialized || this.isDestroyed) return;

		// Convert to render state
		const existingState = this.currentState?.territories.get(territoryId);
		const renderState = this.convertToRenderState(territoryId, state);
		if (existingState?.highlightMode && existingState.highlightMode !== 'none') {
			renderState.highlightMode = existingState.highlightMode;
		}

		// Update state map
		if (this.currentState) {
			this.currentState.territories.set(territoryId, renderState);
		}

		// Update layers
		this.territoryLayer.updateTerritoryState(territoryId, renderState);
		this.troopRenderer.updateTerritoryTroops(territoryId, renderState);
		this.markerRenderer.updateTerritoryMarkers(territoryId, renderState);
	}

	/**
	 * Sets highlight mode for a specific territory
	 */
	setTerritoryHighlight(territoryId: TerritoryId, mode: HighlightMode): void {
		if (!this.isInitialized || this.isDestroyed) return;

		// Update state
		const state = this.currentState?.territories.get(territoryId);
		if (state) {
			state.highlightMode = mode;
		}

		// Update territory layer
		this.territoryLayer.setHighlight(territoryId, mode);
	}

	/**
	 * Sets highlight modes for multiple territories
	 */
	setMultipleTerritoryHighlights(highlights: Map<TerritoryId, HighlightMode>): void {
		if (!this.isInitialized || this.isDestroyed) return;

		// Update states
		if (this.currentState) {
			for (const [territoryId, mode] of highlights) {
				const state = this.currentState.territories.get(territoryId);
				if (state) {
					state.highlightMode = mode;
				}
			}
		}

		// Update territory layer
		this.territoryLayer.setMultipleHighlights(highlights);
	}

	/**
	 * Clears all territory highlights
	 */
	clearAllHighlights(): void {
		if (!this.isInitialized || this.isDestroyed) return;

		// Clear in state
		if (this.currentState) {
			for (const [, state] of this.currentState.territories) {
				state.highlightMode = 'none';
			}
		}

		// Clear in territory layer
		this.territoryLayer.clearAllHighlights();
	}

	/**
	 * Highlights valid attack targets from a source territory
	 */
	highlightAttackTargets(sourceTerritoryId: TerritoryId, validTargets: TerritoryId[]): void {
		const highlights = new Map<TerritoryId, HighlightMode>();

		// Highlight source as attack source
		highlights.set(sourceTerritoryId, 'attack-source');

		// Highlight valid targets
		for (const targetId of validTargets) {
			highlights.set(targetId, 'valid-target');
		}

		this.setMultipleTerritoryHighlights(highlights);
	}

	/**
	 * Highlights valid maneuver destinations from a source territory
	 */
	highlightManeuverTargets(sourceTerritoryId: TerritoryId, validTargets: TerritoryId[]): void {
		const highlights = new Map<TerritoryId, HighlightMode>();

		// Highlight source as selected
		highlights.set(sourceTerritoryId, 'selected');

		// Highlight valid targets
		for (const targetId of validTargets) {
			highlights.set(targetId, 'maneuver-target');
		}

		this.setMultipleTerritoryHighlights(highlights);
	}

	/**
	 * Gets the currently hovered territory ID
	 */
	getHoveredTerritoryId(): TerritoryId | null {
		return this.territoryLayer.getHoveredTerritoryId();
	}

	/**
	 * Gets a territory's position on the board
	 */
	getTerritoryPosition(territoryId: TerritoryId): { x: number; y: number } | null {
		return this.territoryLayer.getTerritoryPosition(territoryId);
	}

	/**
	 * Gets the current render state for a territory
	 */
	getTerritoryRenderState(territoryId: TerritoryId): TerritoryRenderState | undefined {
		return this.currentState?.territories.get(territoryId);
	}

	/**
	 * Gets the app ticker
	 */
	getTicker(): Ticker {
		return this.app.ticker;
	}

	/**
	 * Cleans up all resources
	 */
	destroy(): void {
		if (this.isDestroyed) return;
		this.isDestroyed = true;

		// Destroy layers
		this.territoryLayer.destroy();
		this.troopRenderer.destroy();
		this.markerRenderer.destroy();

		// Destroy background
		if (this.backgroundSprite) {
			this.backgroundSprite.destroy();
			this.backgroundSprite = null;
		}

		// Destroy main container
		this.container.destroy({ children: true });

		// Clear state
		this.currentState = null;
		this.playerColors.clear();
	}
}

/**
 * Creates a new BoardRenderer instance
 */
export function createBoardRenderer(
	app: Application,
	config?: BoardRendererConfig
): BoardRenderer {
	return new BoardRenderer(app, config);
}
