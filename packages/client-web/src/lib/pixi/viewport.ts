/**
 * Viewport Controls for PixiJS
 * Implements pan (drag) and zoom (scroll/pinch) functionality
 */

import { Container, type Application, type FederatedPointerEvent } from 'pixi.js';
import { BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_ZOOM, BOARD_MAX_ZOOM } from '../constants.js';
import type { ViewportState } from '../types.js';

/**
 * Configuration options for the viewport
 */
export interface ViewportOptions {
	/** Width of the content (defaults to BOARD_WIDTH) */
	contentWidth?: number;
	/** Height of the content (defaults to BOARD_HEIGHT) */
	contentHeight?: number;
	/** Minimum zoom level (defaults to BOARD_MIN_ZOOM) */
	minZoom?: number;
	/** Maximum zoom level (defaults to BOARD_MAX_ZOOM) */
	maxZoom?: number;
	/** Initial scale (defaults to fit content to screen) */
	initialScale?: number;
	/** Enable smooth zoom animation (defaults to true) */
	smoothZoom?: boolean;
	/** Zoom sensitivity for scroll wheel (defaults to 0.1) */
	zoomSensitivity?: number;
	/** Callback when viewport state changes */
	onViewportChange?: (state: ViewportState) => void;
}

/**
 * Default viewport options
 */
const DEFAULT_OPTIONS: Required<ViewportOptions> = {
	contentWidth: BOARD_WIDTH,
	contentHeight: BOARD_HEIGHT,
	minZoom: BOARD_MIN_ZOOM,
	maxZoom: BOARD_MAX_ZOOM,
	initialScale: 1,
	smoothZoom: true,
	zoomSensitivity: 0.1,
	onViewportChange: () => {}
};

/**
 * Viewport class that manages pan and zoom controls for a PixiJS container
 */
export class Viewport {
	private app: Application;
	private container: Container;
	private options: Required<ViewportOptions>;

	// Pan state
	private isDragging = false;
	private lastPointerPosition = { x: 0, y: 0 };

	// Zoom state (for smooth animation)
	private targetScale = 1;
	private currentScale = 1;

	// Touch pinch state
	private initialPinchDistance = 0;
	private initialPinchScale = 1;
	private pinchCenter = { x: 0, y: 0 };

	// Bound event handlers (for proper cleanup)
	private boundPointerDown: (e: FederatedPointerEvent) => void;
	private boundPointerMove: (e: FederatedPointerEvent) => void;
	private boundPointerUp: (e: FederatedPointerEvent) => void;
	private boundWheel: (e: WheelEvent) => void;
	private boundTouchStart: (e: TouchEvent) => void;
	private boundTouchMove: (e: TouchEvent) => void;
	private boundTouchEnd: (e: TouchEvent) => void;

	constructor(app: Application, options: ViewportOptions = {}) {
		this.app = app;
		this.options = { ...DEFAULT_OPTIONS, ...options };

		// Create the viewport container
		this.container = new Container({ label: 'viewport' });
		this.container.eventMode = 'static';
		this.container.cursor = 'grab';

		// Set initial scale and position
		this.currentScale = this.options.initialScale;
		this.targetScale = this.options.initialScale;
		this.container.scale.set(this.currentScale);

		// Center the viewport initially
		this.centerViewport();

		// Add to stage
		app.stage.addChild(this.container);

		// Bind event handlers
		this.boundPointerDown = this.onPointerDown.bind(this);
		this.boundPointerMove = this.onPointerMove.bind(this);
		this.boundPointerUp = this.onPointerUp.bind(this);
		this.boundWheel = this.onWheel.bind(this);
		this.boundTouchStart = this.onTouchStart.bind(this);
		this.boundTouchMove = this.onTouchMove.bind(this);
		this.boundTouchEnd = this.onTouchEnd.bind(this);

		// Setup event listeners
		this.setupEventListeners();

		// Setup animation loop for smooth zoom
		if (this.options.smoothZoom) {
			app.ticker.add(this.updateZoom, this);
		}
	}

	/**
	 * Get the viewport container to add content to
	 */
	get content(): Container {
		return this.container;
	}

	/**
	 * Get current viewport state
	 */
	get state(): ViewportState {
		return {
			x: this.container.x,
			y: this.container.y,
			scale: this.currentScale,
			isDragging: this.isDragging
		};
	}

	/**
	 * Centers the viewport on the content
	 */
	centerViewport(): void {
		const screenWidth = this.app.screen.width;
		const screenHeight = this.app.screen.height;
		const contentWidth = this.options.contentWidth * this.currentScale;
		const contentHeight = this.options.contentHeight * this.currentScale;

		this.container.x = (screenWidth - contentWidth) / 2;
		this.container.y = (screenHeight - contentHeight) / 2;

		this.constrainViewport();
		this.notifyChange();
	}

	/**
	 * Sets the viewport position
	 */
	setPosition(x: number, y: number): void {
		this.container.x = x;
		this.container.y = y;
		this.constrainViewport();
		this.notifyChange();
	}

	/**
	 * Sets the viewport scale
	 */
	setScale(scale: number, animate = true): void {
		const clampedScale = Math.max(this.options.minZoom, Math.min(this.options.maxZoom, scale));

		if (animate && this.options.smoothZoom) {
			this.targetScale = clampedScale;
		} else {
			this.targetScale = clampedScale;
			this.currentScale = clampedScale;
			this.container.scale.set(this.currentScale);
			this.constrainViewport();
			this.notifyChange();
		}
	}

	/**
	 * Zooms to a specific point on the screen
	 */
	zoomToPoint(screenX: number, screenY: number, newScale: number): void {
		const clampedScale = Math.max(this.options.minZoom, Math.min(this.options.maxZoom, newScale));

		// Calculate new position to keep the point under cursor stationary
		const worldX = (screenX - this.container.x) / this.currentScale;
		const worldY = (screenY - this.container.y) / this.currentScale;

		this.currentScale = clampedScale;
		this.targetScale = clampedScale;
		this.container.scale.set(this.currentScale);

		this.container.x = screenX - worldX * this.currentScale;
		this.container.y = screenY - worldY * this.currentScale;

		this.constrainViewport();
		this.notifyChange();
	}

	/**
	 * Fits the content to the screen
	 */
	fitToScreen(padding = 20): void {
		const screenWidth = this.app.screen.width - padding * 2;
		const screenHeight = this.app.screen.height - padding * 2;

		const scaleX = screenWidth / this.options.contentWidth;
		const scaleY = screenHeight / this.options.contentHeight;
		const scale = Math.min(scaleX, scaleY, this.options.maxZoom);

		this.setScale(scale, false);
		this.centerViewport();
	}

	/**
	 * Constrains the viewport to prevent scrolling too far
	 */
	private constrainViewport(): void {
		const screenWidth = this.app.screen.width;
		const screenHeight = this.app.screen.height;
		const contentWidth = this.options.contentWidth * this.currentScale;
		const contentHeight = this.options.contentHeight * this.currentScale;

		// Allow some padding beyond content edges
		const padding = 100;

		// Calculate bounds
		const minX = Math.min(screenWidth - contentWidth - padding, padding);
		const maxX = Math.max(screenWidth - contentWidth - padding, padding);
		const minY = Math.min(screenHeight - contentHeight - padding, padding);
		const maxY = Math.max(screenHeight - contentHeight - padding, padding);

		// Clamp position
		if (contentWidth < screenWidth) {
			// Center if content is smaller than screen
			this.container.x = (screenWidth - contentWidth) / 2;
		} else {
			this.container.x = Math.max(minX, Math.min(maxX, this.container.x));
		}

		if (contentHeight < screenHeight) {
			// Center if content is smaller than screen
			this.container.y = (screenHeight - contentHeight) / 2;
		} else {
			this.container.y = Math.max(minY, Math.min(maxY, this.container.y));
		}
	}

	/**
	 * Notifies the callback of viewport state changes
	 */
	private notifyChange(): void {
		this.options.onViewportChange(this.state);
	}

	/**
	 * Sets up all event listeners for pan/zoom
	 */
	private setupEventListeners(): void {
		// PixiJS pointer events for panning
		this.container.on('pointerdown', this.boundPointerDown);
		this.container.on('pointermove', this.boundPointerMove);
		this.container.on('pointerup', this.boundPointerUp);
		this.container.on('pointerupoutside', this.boundPointerUp);

		// Native wheel event for zooming
		const canvas = this.app.canvas as HTMLCanvasElement;
		canvas.addEventListener('wheel', this.boundWheel, { passive: false });

		// Touch events for pinch zoom
		canvas.addEventListener('touchstart', this.boundTouchStart, { passive: false });
		canvas.addEventListener('touchmove', this.boundTouchMove, { passive: false });
		canvas.addEventListener('touchend', this.boundTouchEnd, { passive: false });
	}

	/**
	 * Handles pointer down event (start panning)
	 */
	private onPointerDown(e: FederatedPointerEvent): void {
		// Ignore multi-touch (handled by touch events)
		if (e.pointerType === 'touch') return;

		this.isDragging = true;
		this.container.cursor = 'grabbing';
		this.lastPointerPosition = { x: e.globalX, y: e.globalY };
		this.notifyChange();
	}

	/**
	 * Handles pointer move event (panning)
	 */
	private onPointerMove(e: FederatedPointerEvent): void {
		if (!this.isDragging) return;
		if (e.pointerType === 'touch') return;

		const dx = e.globalX - this.lastPointerPosition.x;
		const dy = e.globalY - this.lastPointerPosition.y;

		this.container.x += dx;
		this.container.y += dy;

		this.lastPointerPosition = { x: e.globalX, y: e.globalY };
		this.constrainViewport();
		this.notifyChange();
	}

	/**
	 * Handles pointer up event (stop panning)
	 */
	private onPointerUp(_e: FederatedPointerEvent): void {
		this.isDragging = false;
		this.container.cursor = 'grab';
		this.notifyChange();
	}

	/**
	 * Handles mouse wheel event (zooming)
	 */
	private onWheel(e: WheelEvent): void {
		e.preventDefault();

		const delta = -Math.sign(e.deltaY) * this.options.zoomSensitivity;
		const newScale = this.currentScale * (1 + delta);

		// Get mouse position relative to canvas
		const rect = (this.app.canvas as HTMLCanvasElement).getBoundingClientRect();
		const mouseX = e.clientX - rect.left;
		const mouseY = e.clientY - rect.top;

		this.zoomToPoint(mouseX, mouseY, newScale);
	}

	/**
	 * Handles touch start event (for pinch zoom and pan)
	 */
	private onTouchStart(e: TouchEvent): void {
		if (e.touches.length === 1) {
			// Single touch - start panning
			this.isDragging = true;
			this.container.cursor = 'grabbing';
			this.lastPointerPosition = {
				x: e.touches[0].clientX,
				y: e.touches[0].clientY
			};
			this.notifyChange();
		} else if (e.touches.length === 2) {
			// Two touches - start pinch zoom
			e.preventDefault();
			this.isDragging = false;

			const touch1 = e.touches[0];
			const touch2 = e.touches[1];

			this.initialPinchDistance = Math.hypot(
				touch2.clientX - touch1.clientX,
				touch2.clientY - touch1.clientY
			);
			this.initialPinchScale = this.currentScale;

			// Calculate pinch center
			const rect = (this.app.canvas as HTMLCanvasElement).getBoundingClientRect();
			this.pinchCenter = {
				x: (touch1.clientX + touch2.clientX) / 2 - rect.left,
				y: (touch1.clientY + touch2.clientY) / 2 - rect.top
			};
		}
	}

	/**
	 * Handles touch move event (for pinch zoom and pan)
	 */
	private onTouchMove(e: TouchEvent): void {
		if (e.touches.length === 1 && this.isDragging) {
			// Single touch - panning
			const touch = e.touches[0];
			const dx = touch.clientX - this.lastPointerPosition.x;
			const dy = touch.clientY - this.lastPointerPosition.y;

			this.container.x += dx;
			this.container.y += dy;

			this.lastPointerPosition = { x: touch.clientX, y: touch.clientY };
			this.constrainViewport();
			this.notifyChange();
		} else if (e.touches.length === 2) {
			// Two touches - pinch zoom
			e.preventDefault();

			const touch1 = e.touches[0];
			const touch2 = e.touches[1];

			const currentDistance = Math.hypot(
				touch2.clientX - touch1.clientX,
				touch2.clientY - touch1.clientY
			);

			const scaleFactor = currentDistance / this.initialPinchDistance;
			const newScale = this.initialPinchScale * scaleFactor;

			this.zoomToPoint(this.pinchCenter.x, this.pinchCenter.y, newScale);
		}
	}

	/**
	 * Handles touch end event
	 */
	private onTouchEnd(e: TouchEvent): void {
		if (e.touches.length === 0) {
			this.isDragging = false;
			this.container.cursor = 'grab';
			this.notifyChange();
		} else if (e.touches.length === 1) {
			// Went from pinch back to single touch
			this.isDragging = true;
			this.lastPointerPosition = {
				x: e.touches[0].clientX,
				y: e.touches[0].clientY
			};
		}
	}

	/**
	 * Smooth zoom animation update (called by ticker)
	 */
	private updateZoom(): void {
		if (Math.abs(this.targetScale - this.currentScale) < 0.001) {
			return;
		}

		// Lerp towards target scale
		this.currentScale += (this.targetScale - this.currentScale) * 0.15;
		this.container.scale.set(this.currentScale);
		this.constrainViewport();
		this.notifyChange();
	}

	/**
	 * Cleans up all event listeners and resources
	 */
	destroy(): void {
		// Remove PixiJS event listeners
		this.container.off('pointerdown', this.boundPointerDown);
		this.container.off('pointermove', this.boundPointerMove);
		this.container.off('pointerup', this.boundPointerUp);
		this.container.off('pointerupoutside', this.boundPointerUp);

		// Remove native event listeners
		const canvas = this.app.canvas as HTMLCanvasElement;
		canvas.removeEventListener('wheel', this.boundWheel);
		canvas.removeEventListener('touchstart', this.boundTouchStart);
		canvas.removeEventListener('touchmove', this.boundTouchMove);
		canvas.removeEventListener('touchend', this.boundTouchEnd);

		// Remove from ticker
		if (this.options.smoothZoom) {
			this.app.ticker.remove(this.updateZoom, this);
		}

		// Destroy container
		this.container.destroy({ children: true });
	}
}

/**
 * Creates a viewport with pan/zoom controls
 *
 * @param app - The PixiJS Application
 * @param options - Viewport configuration options
 * @returns The created Viewport instance
 *
 * @example
 * ```ts
 * const viewport = createViewport(app, {
 *   contentWidth: 2048,
 *   contentHeight: 1536,
 *   onViewportChange: (state) => console.log(state)
 * });
 *
 * // Add content to viewport
 * viewport.content.addChild(boardSprite);
 *
 * // Cleanup
 * viewport.destroy();
 * ```
 */
export function createViewport(app: Application, options: ViewportOptions = {}): Viewport {
	return new Viewport(app, options);
}
