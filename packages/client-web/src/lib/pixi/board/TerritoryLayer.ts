/**
 * TerritoryLayer - Handles territory overlays and interactions
 *
 * Renders interactive hit areas for each territory and handles
 * mouse/touch events for selection, hovering, and highlighting.
 */

import { Container, Graphics, type FederatedPointerEvent } from 'pixi.js';
import type {
	TerritoryConfig,
	TerritoryRenderState,
	TerritoryEventCallback,
	HighlightMode,
	TerritoryEvent
} from './types.js';
import { TERRITORY_POSITIONS } from './territory-positions.js';

/**
 * Color constants for territory highlighting
 */
const HIGHLIGHT_COLORS = {
	none: { fill: 0xffffff, alpha: 0 },
	hover: { fill: 0xffffff, alpha: 0.2 },
	selected: { fill: 0xffd700, alpha: 0.4 },
	'valid-target': { fill: 0x22c55e, alpha: 0.35 },
	'attack-source': { fill: 0xef4444, alpha: 0.4 },
	'maneuver-target': { fill: 0x3b82f6, alpha: 0.35 }
} as const;

/**
 * Border colors for ownership indication
 */
const BORDER_WIDTH = 2;
const BORDER_ALPHA = 0.6;

/**
 * Individual territory hit area and visual representation
 */
class TerritoryHitArea {
	readonly container: Container;
	readonly config: TerritoryConfig;

	private graphics: Graphics;
	private borderGraphics: Graphics;
	private currentState: TerritoryRenderState | null = null;
	private isHovered = false;

	constructor(config: TerritoryConfig) {
		this.config = config;

		// Create container for this territory
		this.container = new Container({ label: `territory-${config.id}` });
		this.container.position.set(config.position.x, config.position.y);

		// Create border graphics (drawn beneath fill)
		this.borderGraphics = new Graphics();
		this.borderGraphics.label = 'border';
		this.container.addChild(this.borderGraphics);

		// Create main graphics for fill
		this.graphics = new Graphics();
		this.graphics.label = 'fill';
		this.container.addChild(this.graphics);

		// Setup interactivity
		this.container.eventMode = 'static';
		this.container.cursor = 'pointer';

		// Draw initial state (invisible hit area)
		this.drawHitArea();
	}

	/**
	 * Draws the invisible hit area for click detection
	 */
	private drawHitArea(): void {
		this.graphics.clear();
		// Draw a circle hit area (invisible by default)
		this.graphics.circle(0, 0, this.config.hitRadius);
		this.graphics.fill({ color: 0xffffff, alpha: 0 });
	}

	/**
	 * Updates the territory visual state
	 */
	updateState(state: TerritoryRenderState | null): void {
		this.currentState = state;
		this.redraw();
	}

	/**
	 * Sets the hover state
	 */
	setHovered(hovered: boolean): void {
		this.isHovered = hovered;
		this.redraw();
	}

	/**
	 * Redraws the territory visuals based on current state
	 */
	private redraw(): void {
		this.graphics.clear();
		this.borderGraphics.clear();

		// Determine highlight mode
		let highlightMode: HighlightMode = 'none';
		if (this.currentState) {
			highlightMode = this.currentState.highlightMode;
		}

		// Apply hover highlight if no other highlight is active
		if (this.isHovered && highlightMode === 'none') {
			highlightMode = 'hover';
		}

		// Get highlight colors
		const highlight = HIGHLIGHT_COLORS[highlightMode];

		// Draw owner border if territory has an owner
		if (this.currentState?.ownerColor) {
			const borderColor = parseInt(this.currentState.ownerColor.replace('#', ''), 16);
			this.borderGraphics.circle(0, 0, this.config.hitRadius);
			this.borderGraphics.stroke({
				color: borderColor,
				width: BORDER_WIDTH,
				alpha: BORDER_ALPHA
			});
		}

		// Draw highlight fill
		this.graphics.circle(0, 0, this.config.hitRadius);
		this.graphics.fill({ color: highlight.fill, alpha: highlight.alpha });
	}

	/**
	 * Gets the current state
	 */
	getState(): TerritoryRenderState | null {
		return this.currentState;
	}

	/**
	 * Cleans up resources
	 */
	destroy(): void {
		this.graphics.destroy();
		this.borderGraphics.destroy();
		this.container.destroy({ children: true });
	}
}

/**
 * TerritoryLayer manages all territory hit areas and interactions
 */
export class TerritoryLayer {
	readonly container: Container;

	private territories: Map<string, TerritoryHitArea> = new Map();
	private eventCallback: TerritoryEventCallback | null = null;
	private hoveredTerritoryId: string | null = null;
	private isDestroyed = false;

	constructor() {
		// Create main container
		this.container = new Container({ label: 'territory-layer' });

		// Initialize all territory hit areas
		this.initializeTerritories();
	}

	/**
	 * Creates hit areas for all territories
	 */
	private initializeTerritories(): void {
		for (const config of TERRITORY_POSITIONS) {
			const hitArea = new TerritoryHitArea(config);

			// Setup event handlers
			hitArea.container.on('pointerover', () => this.handlePointerOver(config.id));
			hitArea.container.on('pointerout', () => this.handlePointerOut(config.id));
			hitArea.container.on('pointertap', (e: FederatedPointerEvent) =>
				this.handlePointerTap(config.id, e)
			);
			hitArea.container.on('rightclick', (e: FederatedPointerEvent) =>
				this.handleRightClick(config.id, e)
			);

			this.territories.set(config.id, hitArea);
			this.container.addChild(hitArea.container);
		}
	}

	/**
	 * Sets the callback for territory events
	 */
	setEventCallback(callback: TerritoryEventCallback | null): void {
		this.eventCallback = callback;
	}

	/**
	 * Emits a territory event
	 */
	private emitEvent(event: TerritoryEvent): void {
		if (this.eventCallback) {
			this.eventCallback(event);
		}
	}

	/**
	 * Handles pointer entering a territory
	 */
	private handlePointerOver(territoryId: string): void {
		if (this.isDestroyed) return;

		const hitArea = this.territories.get(territoryId);
		if (hitArea) {
			hitArea.setHovered(true);
			this.hoveredTerritoryId = territoryId;
			this.emitEvent({ type: 'hover', territoryId });
		}
	}

	/**
	 * Handles pointer leaving a territory
	 */
	private handlePointerOut(territoryId: string): void {
		if (this.isDestroyed) return;

		const hitArea = this.territories.get(territoryId);
		if (hitArea) {
			hitArea.setHovered(false);
			if (this.hoveredTerritoryId === territoryId) {
				this.hoveredTerritoryId = null;
				this.emitEvent({ type: 'hover', territoryId: null });
			}
		}
	}

	/**
	 * Handles territory click/tap
	 */
	private handlePointerTap(territoryId: string, e: FederatedPointerEvent): void {
		if (this.isDestroyed) return;

		// Prevent event from propagating to viewport (which would cause pan)
		e.stopPropagation();

		this.emitEvent({ type: 'click', territoryId });
	}

	/**
	 * Handles right-click on territory
	 */
	private handleRightClick(territoryId: string, e: FederatedPointerEvent): void {
		if (this.isDestroyed) return;

		e.preventDefault();
		e.stopPropagation();

		this.emitEvent({ type: 'rightclick', territoryId });
	}

	/**
	 * Updates all territory states
	 */
	updateStates(states: Map<string, TerritoryRenderState>): void {
		for (const [territoryId, hitArea] of this.territories) {
			const state = states.get(territoryId) ?? null;
			hitArea.updateState(state);
		}
	}

	/**
	 * Updates a single territory state
	 */
	updateTerritoryState(territoryId: string, state: TerritoryRenderState | null): void {
		const hitArea = this.territories.get(territoryId);
		if (hitArea) {
			hitArea.updateState(state);
		}
	}

	/**
	 * Sets the highlight mode for a specific territory
	 */
	setHighlight(territoryId: string, mode: HighlightMode): void {
		const hitArea = this.territories.get(territoryId);
		if (hitArea) {
			const currentState = hitArea.getState();
			if (currentState) {
				hitArea.updateState({ ...currentState, highlightMode: mode });
			} else {
				// Create minimal state just for highlighting
				hitArea.updateState({
					id: territoryId,
					ownerId: null,
					ownerColor: null,
					troops: 0,
					highlightMode: mode
				});
			}
		}
	}

	/**
	 * Clears all highlights
	 */
	clearAllHighlights(): void {
		for (const [, hitArea] of this.territories) {
			const state = hitArea.getState();
			if (state && state.highlightMode !== 'none') {
				hitArea.updateState({ ...state, highlightMode: 'none' });
			}
		}
	}

	/**
	 * Sets highlights for multiple territories at once
	 */
	setMultipleHighlights(highlights: Map<string, HighlightMode>): void {
		// First clear all existing highlights
		for (const [territoryId, hitArea] of this.territories) {
			const newMode = highlights.get(territoryId) ?? 'none';
			const state = hitArea.getState();
			if (state) {
				hitArea.updateState({ ...state, highlightMode: newMode });
			} else if (newMode !== 'none') {
				hitArea.updateState({
					id: territoryId,
					ownerId: null,
					ownerColor: null,
					troops: 0,
					highlightMode: newMode
				});
			}
		}
	}

	/**
	 * Gets the currently hovered territory ID
	 */
	getHoveredTerritoryId(): string | null {
		return this.hoveredTerritoryId;
	}

	/**
	 * Gets a territory's position
	 */
	getTerritoryPosition(territoryId: string): { x: number; y: number } | null {
		const hitArea = this.territories.get(territoryId);
		if (hitArea) {
			return { ...hitArea.config.position };
		}
		return null;
	}

	/**
	 * Cleans up all resources
	 */
	destroy(): void {
		this.isDestroyed = true;
		this.eventCallback = null;

		for (const [, hitArea] of this.territories) {
			hitArea.destroy();
		}
		this.territories.clear();

		this.container.destroy({ children: true });
	}
}
