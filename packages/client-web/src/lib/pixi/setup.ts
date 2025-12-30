/**
 * PixiJS 8 Application Setup
 * Handles initialization and configuration of the PixiJS application
 */

import { Application } from 'pixi.js';

/**
 * Options for initializing the PixiJS application
 */
export interface PixiSetupOptions {
	/** The HTML element to resize to (defaults to parent container) */
	resizeTo?: HTMLElement | Window;
	/** Background color (defaults to transparent) */
	backgroundColor?: string | number;
	/** Background alpha (defaults to 1) */
	backgroundAlpha?: number;
	/** Enable anti-aliasing (defaults to true) */
	antialias?: boolean;
	/** Resolution multiplier for retina displays (defaults to device pixel ratio) */
	resolution?: number;
	/** Whether to auto-adjust canvas for resolution (defaults to true) */
	autoDensity?: boolean;
}

/**
 * Default options for PixiJS setup
 */
const DEFAULT_OPTIONS: PixiSetupOptions = {
	backgroundColor: 0x1a1a2e,
	backgroundAlpha: 1,
	antialias: true,
	resolution: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
	autoDensity: true
};

/**
 * Creates and initializes a PixiJS Application
 *
 * @param container - The HTML element to attach the canvas to
 * @param options - Configuration options for the application
 * @returns Promise resolving to the initialized Application
 *
 * @example
 * ```ts
 * const app = await createPixiApp(containerElement, {
 *   backgroundColor: 0x1099bb,
 *   antialias: true
 * });
 * ```
 */
export async function createPixiApp(
	container: HTMLElement,
	options: PixiSetupOptions = {}
): Promise<Application> {
	const mergedOptions = { ...DEFAULT_OPTIONS, ...options };

	const app = new Application();

	await app.init({
		resizeTo: mergedOptions.resizeTo ?? container,
		backgroundColor: mergedOptions.backgroundColor,
		backgroundAlpha: mergedOptions.backgroundAlpha,
		antialias: mergedOptions.antialias,
		resolution: mergedOptions.resolution,
		autoDensity: mergedOptions.autoDensity,
		// Prefer WebGL for broader compatibility, WebGPU as fallback
		preference: 'webgl'
	});

	// Append canvas to container
	container.appendChild(app.canvas);

	// Set canvas styles for proper rendering
	const canvas = app.canvas as HTMLCanvasElement;
	canvas.style.display = 'block';
	canvas.style.width = '100%';
	canvas.style.height = '100%';
	// Prevent touch gestures from scrolling on mobile
	canvas.style.touchAction = 'none';

	return app;
}

/**
 * Destroys a PixiJS application and cleans up resources
 *
 * @param app - The Application to destroy
 * @param removeCanvas - Whether to remove the canvas from the DOM (defaults to true)
 */
export function destroyPixiApp(app: Application, removeCanvas: boolean = true): void {
	if (!app) return;

	// Get canvas reference before destroying
	const canvas = app.canvas;

	// Destroy the application and all its resources
	app.destroy(true, {
		children: true,
		texture: true,
		textureSource: true
	});

	// Remove canvas from DOM if requested
	if (removeCanvas && canvas?.parentNode) {
		canvas.parentNode.removeChild(canvas);
	}
}

/**
 * Resizes the PixiJS application to fit its container
 * Note: This is usually handled automatically if resizeTo is set,
 * but can be called manually if needed
 *
 * @param app - The Application to resize
 */
export function resizePixiApp(app: Application): void {
	if (!app?.renderer) return;

	app.resize();
}
