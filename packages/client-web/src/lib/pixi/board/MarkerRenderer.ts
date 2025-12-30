/**
 * MarkerRenderer - Renders cities, scars, and HQ markers
 *
 * Displays visual markers for permanent board modifications
 * like cities, scars, and player headquarters.
 */

import { Container, Graphics, Text, type TextStyleOptions } from 'pixi.js';
import type { City, Scar, CityType } from '@risklegacy/shared';
import type { TerritoryRenderState } from './types.js';
import { TERRITORY_CONFIG_MAP } from './territory-positions.js';
import { PLAYER_COLORS } from '$lib/constants.js';

/**
 * Marker visual configuration
 */
const MARKER_CONFIG = {
	// City marker settings
	city: {
		minor: {
			size: 8,
			color: 0xfbbf24, // Amber
			borderColor: 0x92400e
		},
		major: {
			size: 12,
			color: 0xf59e0b, // Orange
			borderColor: 0x78350f
		},
		world_capital: {
			size: 16,
			color: 0xef4444, // Red
			borderColor: 0x7f1d1d
		}
	},
	// HQ marker settings
	hq: {
		size: 20,
		borderWidth: 3,
		starPoints: 5
	},
	// Scar marker settings
	scar: {
		size: 10,
		color: 0x6b7280, // Gray
		iconSize: 8
	},
	// Offset from territory center
	offset: {
		city: { x: 25, y: -15 },
		hq: { x: -25, y: -15 },
		scar: { x: 0, y: -30 }
	},
	// Label settings
	label: {
		fontSize: 9,
		fontFamily: 'Arial, sans-serif',
		color: 0xffffff,
		offsetY: 14
	}
} as const;

/**
 * Scar icon identifiers
 */
const SCAR_ICONS: Record<string, string> = {
	bunker: '🛡',
	ammo_shortage: '⚠',
	mercenaries: '💀',
	defense_modifier: '🔰',
	attack_modifier: '⚔',
	recruitment_modifier: '👥',
	custom: '✖'
};

/**
 * Individual marker display for a territory
 */
class TerritoryMarkers {
	readonly container: Container;
	readonly territoryId: string;

	private cityContainer: Container;
	private hqContainer: Container;
	private scarContainer: Container;

	private cityGraphics: Graphics | null = null;
	private cityLabel: Text | null = null;
	private hqGraphics: Graphics | null = null;
	private scarGraphics: Graphics | null = null;
	private scarIcon: Text | null = null;

	private currentState: {
		city?: City;
		hq?: { playerId: string; isStartingHq: boolean };
		scar?: Scar;
		ownerColor: string | null;
	} | null = null;

	constructor(territoryId: string, baseX: number, baseY: number) {
		this.territoryId = territoryId;

		// Create main container
		this.container = new Container({ label: `markers-${territoryId}` });
		this.container.position.set(baseX, baseY);

		// Create sub-containers for each marker type
		this.cityContainer = new Container({ label: 'city' });
		this.cityContainer.position.set(MARKER_CONFIG.offset.city.x, MARKER_CONFIG.offset.city.y);
		this.container.addChild(this.cityContainer);

		this.hqContainer = new Container({ label: 'hq' });
		this.hqContainer.position.set(MARKER_CONFIG.offset.hq.x, MARKER_CONFIG.offset.hq.y);
		this.container.addChild(this.hqContainer);

		this.scarContainer = new Container({ label: 'scar' });
		this.scarContainer.position.set(MARKER_CONFIG.offset.scar.x, MARKER_CONFIG.offset.scar.y);
		this.container.addChild(this.scarContainer);
	}

	/**
	 * Updates markers based on territory state
	 */
	update(state: TerritoryRenderState | null): void {
		// Check what changed
		const prevCity = this.currentState?.city;
		const prevHq = this.currentState?.hq;
		const prevScar = this.currentState?.scar;
		const prevOwnerColor = this.currentState?.ownerColor;

		this.currentState = state
			? {
					city: state.city,
					hq: state.hq,
					scar: state.scar,
					ownerColor: state.ownerColor
				}
			: null;

		// Update city marker if changed
		if (state?.city !== prevCity) {
			this.updateCity(state?.city);
		}

		// Update HQ marker if changed
		if (
			state?.hq !== prevHq ||
			(state?.hq && state.ownerColor !== prevOwnerColor)
		) {
			this.updateHq(state?.hq, state?.ownerColor ?? null);
		}

		// Update scar marker if changed
		if (state?.scar !== prevScar) {
			this.updateScar(state?.scar);
		}
	}

	/**
	 * Updates city marker
	 */
	private updateCity(city: City | undefined): void {
		// Clear existing city marker
		if (this.cityGraphics) {
			this.cityGraphics.destroy();
			this.cityGraphics = null;
		}
		if (this.cityLabel) {
			this.cityLabel.destroy();
			this.cityLabel = null;
		}

		if (!city) return;

		// Create city graphics
		this.cityGraphics = new Graphics();
		const config = MARKER_CONFIG.city[city.type as CityType];

		// Draw city marker (diamond shape for cities)
		this.cityGraphics.poly([
			{ x: 0, y: -config.size },
			{ x: config.size, y: 0 },
			{ x: 0, y: config.size },
			{ x: -config.size, y: 0 }
		]);
		this.cityGraphics.fill({ color: config.color });
		this.cityGraphics.stroke({ color: config.borderColor, width: 2 });

		this.cityContainer.addChild(this.cityGraphics);

		// Add city name label if it has one
		if (city.name) {
			const textStyle: TextStyleOptions = {
				fontFamily: MARKER_CONFIG.label.fontFamily,
				fontSize: MARKER_CONFIG.label.fontSize,
				fill: MARKER_CONFIG.label.color,
				fontWeight: 'bold'
			};
			this.cityLabel = new Text({ text: city.name, style: textStyle });
			this.cityLabel.anchor.set(0.5, 0);
			this.cityLabel.position.set(0, MARKER_CONFIG.label.offsetY);
			this.cityContainer.addChild(this.cityLabel);
		}
	}

	/**
	 * Updates HQ marker
	 */
	private updateHq(
		hq: { playerId: string; isStartingHq: boolean } | undefined,
		ownerColor: string | null
	): void {
		// Clear existing HQ marker
		if (this.hqGraphics) {
			this.hqGraphics.destroy();
			this.hqGraphics = null;
		}

		if (!hq) return;

		// Get color for HQ (use owner color or fall back to player color)
		let color = 0xffffff;
		if (ownerColor) {
			color = parseInt(ownerColor.replace('#', ''), 16);
		} else {
			// Try to get player color from player index (hacky but works for display)
			const playerIndex = parseInt(hq.playerId, 10);
			if (!isNaN(playerIndex) && playerIndex < PLAYER_COLORS.length) {
				color = parseInt(PLAYER_COLORS[playerIndex].replace('#', ''), 16);
			}
		}

		// Create HQ graphics (star shape)
		this.hqGraphics = new Graphics();

		const size = MARKER_CONFIG.hq.size;
		const points = MARKER_CONFIG.hq.starPoints;
		const starPoints: { x: number; y: number }[] = [];

		// Create star points
		for (let i = 0; i < points * 2; i++) {
			const angle = (i * Math.PI) / points - Math.PI / 2;
			const radius = i % 2 === 0 ? size : size * 0.5;
			starPoints.push({
				x: Math.cos(angle) * radius,
				y: Math.sin(angle) * radius
			});
		}

		this.hqGraphics.poly(starPoints);
		this.hqGraphics.fill({ color });
		this.hqGraphics.stroke({
			color: hq.isStartingHq ? 0xffd700 : 0x1f2937,
			width: MARKER_CONFIG.hq.borderWidth
		});

		this.hqContainer.addChild(this.hqGraphics);
	}

	/**
	 * Updates scar marker
	 */
	private updateScar(scar: Scar | undefined): void {
		// Clear existing scar marker
		if (this.scarGraphics) {
			this.scarGraphics.destroy();
			this.scarGraphics = null;
		}
		if (this.scarIcon) {
			this.scarIcon.destroy();
			this.scarIcon = null;
		}

		if (!scar) return;

		// Create scar background
		this.scarGraphics = new Graphics();
		const size = MARKER_CONFIG.scar.size;

		this.scarGraphics.circle(0, 0, size);
		this.scarGraphics.fill({ color: MARKER_CONFIG.scar.color });
		this.scarGraphics.stroke({ color: 0x374151, width: 1 });

		this.scarContainer.addChild(this.scarGraphics);

		// Add scar icon
		const iconChar = this.getScarIcon(scar.effect.type);
		const textStyle: TextStyleOptions = {
			fontFamily: MARKER_CONFIG.label.fontFamily,
			fontSize: MARKER_CONFIG.scar.iconSize,
			fill: 0xffffff
		};
		this.scarIcon = new Text({ text: iconChar, style: textStyle });
		this.scarIcon.anchor.set(0.5, 0.5);
		this.scarContainer.addChild(this.scarIcon);
	}

	/**
	 * Gets icon character for scar type
	 */
	private getScarIcon(effectType: string): string {
		return SCAR_ICONS[effectType] ?? SCAR_ICONS.custom;
	}

	/**
	 * Cleans up resources
	 */
	destroy(): void {
		this.cityGraphics?.destroy();
		this.cityLabel?.destroy();
		this.hqGraphics?.destroy();
		this.scarGraphics?.destroy();
		this.scarIcon?.destroy();

		this.cityContainer.destroy({ children: true });
		this.hqContainer.destroy({ children: true });
		this.scarContainer.destroy({ children: true });
		this.container.destroy({ children: true });
	}
}

/**
 * MarkerRenderer manages all markers across the board
 */
export class MarkerRenderer {
	readonly container: Container;

	private markers: Map<string, TerritoryMarkers> = new Map();

	constructor() {
		// Create main container
		this.container = new Container({ label: 'marker-layer' });

		// Initialize markers for all territories
		this.initializeMarkers();
	}

	/**
	 * Creates marker containers for all territories
	 */
	private initializeMarkers(): void {
		for (const [territoryId, config] of TERRITORY_CONFIG_MAP) {
			const marker = new TerritoryMarkers(
				territoryId,
				config.position.x,
				config.position.y
			);
			this.markers.set(territoryId, marker);
			this.container.addChild(marker.container);
		}
	}

	/**
	 * Updates all markers with new states
	 */
	updateStates(states: Map<string, TerritoryRenderState>): void {
		for (const [territoryId, marker] of this.markers) {
			const state = states.get(territoryId) ?? null;
			marker.update(state);
		}
	}

	/**
	 * Updates markers for a single territory
	 */
	updateTerritoryMarkers(territoryId: string, state: TerritoryRenderState | null): void {
		const marker = this.markers.get(territoryId);
		if (marker) {
			marker.update(state);
		}
	}

	/**
	 * Cleans up all resources
	 */
	destroy(): void {
		for (const [, marker] of this.markers) {
			marker.destroy();
		}
		this.markers.clear();

		this.container.destroy({ children: true });
	}
}
