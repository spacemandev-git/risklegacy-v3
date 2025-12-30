/**
 * TroopRenderer - Displays troop counts on territories
 *
 * Renders styled circles with troop numbers at territory centers.
 * Supports animations for troop count changes.
 */

import { Container, Graphics, Text, type TextStyleOptions, Ticker } from 'pixi.js';
import type { TerritoryRenderState } from './types.js';
import { TERRITORY_CONFIG_MAP } from './territory-positions.js';
import { TROOP_MOVE_DURATION_MS } from '$lib/constants.js';

/**
 * Visual configuration for troop displays
 */
const TROOP_CONFIG = {
	/** Base circle radius */
	baseRadius: 18,
	/** Border width */
	borderWidth: 2,
	/** Minimum troops to display */
	minTroops: 1,
	/** Font configuration */
	fontSize: 14,
	fontFamily: 'Arial, sans-serif',
	/** Default colors when no owner */
	defaultFill: 0x374151,
	defaultBorder: 0x1f2937,
	defaultText: 0xffffff,
	/** Animation settings */
	bounceScale: 1.3,
	bounceDuration: TROOP_MOVE_DURATION_MS
} as const;

/**
 * Individual troop display for a territory
 */
class TroopDisplay {
	readonly container: Container;
	readonly territoryId: string;

	private background: Graphics;
	private text: Text;
	private currentTroops = 0;
	private currentColor: string | null = null;

	// Animation state
	private isAnimating = false;
	private animationStartTime = 0;
	private animationDuration = TROOP_CONFIG.bounceDuration;

	constructor(territoryId: string, x: number, y: number) {
		this.territoryId = territoryId;

		// Create container
		this.container = new Container({ label: `troops-${territoryId}` });
		this.container.position.set(x, y);
		this.container.visible = false;

		// Create background circle
		this.background = new Graphics();
		this.background.label = 'background';
		this.container.addChild(this.background);

		// Create text
		const textStyle: TextStyleOptions = {
			fontFamily: TROOP_CONFIG.fontFamily,
			fontSize: TROOP_CONFIG.fontSize,
			fontWeight: 'bold',
			fill: TROOP_CONFIG.defaultText
		};
		this.text = new Text({ text: '0', style: textStyle });
		this.text.anchor.set(0.5, 0.5);
		this.text.label = 'count';
		this.container.addChild(this.text);

		// Draw initial state
		this.drawBackground(TROOP_CONFIG.defaultFill, TROOP_CONFIG.defaultBorder);
	}

	/**
	 * Draws the background circle
	 */
	private drawBackground(fillColor: number, borderColor: number): void {
		this.background.clear();

		// Draw border
		this.background.circle(0, 0, TROOP_CONFIG.baseRadius);
		this.background.fill({ color: fillColor });
		this.background.stroke({
			color: borderColor,
			width: TROOP_CONFIG.borderWidth
		});
	}

	/**
	 * Converts hex color string to number
	 */
	private colorToNumber(color: string): number {
		return parseInt(color.replace('#', ''), 16);
	}

	/**
	 * Gets a darker shade of a color for the border
	 */
	private darkenColor(color: number, factor: number = 0.7): number {
		const r = Math.floor(((color >> 16) & 0xff) * factor);
		const g = Math.floor(((color >> 8) & 0xff) * factor);
		const b = Math.floor((color & 0xff) * factor);
		return (r << 16) | (g << 8) | b;
	}

	/**
	 * Updates the display with new state
	 */
	update(state: TerritoryRenderState | null): void {
		// Hide if no troops or no state
		if (!state || state.troops < TROOP_CONFIG.minTroops) {
			this.container.visible = false;
			this.currentTroops = 0;
			return;
		}

		// Show the container
		this.container.visible = true;

		// Check if troops changed (for animation)
		const troopsChanged = state.troops !== this.currentTroops;
		const previousTroops = this.currentTroops;
		this.currentTroops = state.troops;

		// Update text
		this.text.text = String(state.troops);

		// Update colors if owner changed
		if (state.ownerColor !== this.currentColor) {
			this.currentColor = state.ownerColor;
			const fillColor = state.ownerColor
				? this.colorToNumber(state.ownerColor)
				: TROOP_CONFIG.defaultFill;
			const borderColor = this.darkenColor(fillColor);
			this.drawBackground(fillColor, borderColor);
		}

		// Trigger bounce animation if troops increased
		if (troopsChanged && state.troops > previousTroops && previousTroops > 0) {
			this.startBounceAnimation();
		}
	}

	/**
	 * Starts a bounce animation
	 */
	private startBounceAnimation(): void {
		this.isAnimating = true;
		this.animationStartTime = performance.now();
	}

	/**
	 * Updates animation state (called by ticker)
	 */
	updateAnimation(): boolean {
		if (!this.isAnimating) return false;

		const elapsed = performance.now() - this.animationStartTime;
		const progress = Math.min(elapsed / this.animationDuration, 1);

		// Ease-out bounce effect
		const bounce = Math.sin(progress * Math.PI);
		const scale = 1 + (TROOP_CONFIG.bounceScale - 1) * bounce * (1 - progress);

		this.container.scale.set(scale);

		if (progress >= 1) {
			this.isAnimating = false;
			this.container.scale.set(1);
		}

		return this.isAnimating;
	}

	/**
	 * Gets current troop count
	 */
	getTroops(): number {
		return this.currentTroops;
	}

	/**
	 * Checks if currently animating
	 */
	getIsAnimating(): boolean {
		return this.isAnimating;
	}

	/**
	 * Cleans up resources
	 */
	destroy(): void {
		this.background.destroy();
		this.text.destroy();
		this.container.destroy({ children: true });
	}
}

/**
 * TroopRenderer manages all troop displays across the board
 */
export class TroopRenderer {
	readonly container: Container;

	private displays: Map<string, TroopDisplay> = new Map();
	private ticker: Ticker | null = null;
	private hasActiveAnimations = false;
	private boundUpdateTick: () => void;

	constructor() {
		// Create main container
		this.container = new Container({ label: 'troop-layer' });

		// Initialize displays for all territories
		this.initializeDisplays();

		// Bind the update tick method
		this.boundUpdateTick = this.updateTick.bind(this);
	}

	/**
	 * Creates troop displays for all territories
	 */
	private initializeDisplays(): void {
		for (const [territoryId, config] of TERRITORY_CONFIG_MAP) {
			const display = new TroopDisplay(territoryId, config.position.x, config.position.y);
			this.displays.set(territoryId, display);
			this.container.addChild(display.container);
		}
	}

	/**
	 * Sets the ticker for animations
	 */
	setTicker(ticker: Ticker): void {
		// Remove from old ticker if exists
		if (this.ticker) {
			this.ticker.remove(this.boundUpdateTick);
		}

		this.ticker = ticker;

		// Only add to ticker if we have active animations
		if (this.hasActiveAnimations) {
			this.ticker.add(this.boundUpdateTick);
		}
	}

	/**
	 * Updates all troop displays with new states
	 */
	updateStates(states: Map<string, TerritoryRenderState>): void {
		let needsAnimation = false;

		for (const [territoryId, display] of this.displays) {
			const state = states.get(territoryId) ?? null;
			display.update(state);

			if (display.getIsAnimating()) {
				needsAnimation = true;
			}
		}

		// Start/stop ticker based on animation needs
		this.updateTickerState(needsAnimation);
	}

	/**
	 * Updates a single territory's troop display
	 */
	updateTerritoryTroops(territoryId: string, state: TerritoryRenderState | null): void {
		const display = this.displays.get(territoryId);
		if (display) {
			display.update(state);
			this.updateTickerState(display.getIsAnimating() || this.hasActiveAnimations);
		}
	}

	/**
	 * Manages ticker subscription based on animation state
	 */
	private updateTickerState(needsAnimation: boolean): void {
		if (needsAnimation && !this.hasActiveAnimations) {
			this.hasActiveAnimations = true;
			this.ticker?.add(this.boundUpdateTick);
		} else if (!needsAnimation && this.hasActiveAnimations) {
			// Check if any displays are still animating
			let stillAnimating = false;
			for (const [, display] of this.displays) {
				if (display.getIsAnimating()) {
					stillAnimating = true;
					break;
				}
			}
			if (!stillAnimating) {
				this.hasActiveAnimations = false;
				this.ticker?.remove(this.boundUpdateTick);
			}
		}
	}

	/**
	 * Ticker update function for animations
	 */
	private updateTick(): void {
		let stillAnimating = false;

		for (const [, display] of this.displays) {
			if (display.updateAnimation()) {
				stillAnimating = true;
			}
		}

		if (!stillAnimating) {
			this.hasActiveAnimations = false;
			this.ticker?.remove(this.boundUpdateTick);
		}
	}

	/**
	 * Gets the troop count for a specific territory
	 */
	getTroops(territoryId: string): number {
		return this.displays.get(territoryId)?.getTroops() ?? 0;
	}

	/**
	 * Cleans up all resources
	 */
	destroy(): void {
		// Remove from ticker
		if (this.ticker) {
			this.ticker.remove(this.boundUpdateTick);
			this.ticker = null;
		}

		// Destroy all displays
		for (const [, display] of this.displays) {
			display.destroy();
		}
		this.displays.clear();

		this.container.destroy({ children: true });
	}
}
