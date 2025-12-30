/**
 * Asset Loading Utilities for PixiJS
 * Handles loading game assets with progress tracking and caching
 */

import { Assets, Sprite, Texture } from 'pixi.js';
import { ASSETS } from '../constants.js';

/**
 * Asset loading progress state
 */
export interface LoadingProgress {
	/** Progress from 0 to 1 */
	progress: number;
	/** Whether loading is complete */
	isComplete: boolean;
	/** Current asset being loaded (if available) */
	currentAsset?: string;
	/** Error message if loading failed */
	error?: string;
}

/**
 * Asset manifest for the game
 */
export interface GameAssets {
	board: Texture;
}

/**
 * Callback for progress updates
 */
export type ProgressCallback = (progress: LoadingProgress) => void;

/**
 * Asset aliases for easy retrieval
 */
export const ASSET_ALIASES = {
	BOARD: 'game-board',
	BOARD_HIGH_RES: 'game-board-high-res'
} as const;

/**
 * Initializes the asset loader with base path and settings
 */
export async function initAssets(basePath?: string): Promise<void> {
	await Assets.init({
		basePath: basePath ?? '',
		// Skip auto-detection to speed up loading
		skipDetections: true
	});
}

/**
 * Loads all game assets with progress tracking
 *
 * @param onProgress - Callback for progress updates
 * @returns Promise resolving to loaded game assets
 *
 * @example
 * ```ts
 * const assets = await loadGameAssets((progress) => {
 *   console.log(`Loading: ${Math.round(progress.progress * 100)}%`);
 * });
 * ```
 */
export async function loadGameAssets(onProgress?: ProgressCallback): Promise<GameAssets> {
	try {
		// Register assets with aliases
		Assets.add({ alias: ASSET_ALIASES.BOARD, src: ASSETS.board.original });

		// Report starting
		onProgress?.({
			progress: 0,
			isComplete: false,
			currentAsset: ASSETS.board.original
		});

		// Load the board texture with progress tracking
		const board = await Assets.load<Texture>(ASSET_ALIASES.BOARD, (progress) => {
			onProgress?.({
				progress,
				isComplete: false,
				currentAsset: ASSETS.board.original
			});
		});

		// Report completion
		onProgress?.({
			progress: 1,
			isComplete: true
		});

		return { board };
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'Failed to load assets';
		onProgress?.({
			progress: 0,
			isComplete: false,
			error: errorMessage
		});
		throw new Error(`Asset loading failed: ${errorMessage}`);
	}
}

/**
 * Loads a single texture by path or alias
 *
 * @param pathOrAlias - The path or alias of the texture to load
 * @param onProgress - Optional progress callback
 * @returns Promise resolving to the loaded Texture
 */
export async function loadTexture(
	pathOrAlias: string,
	onProgress?: ProgressCallback
): Promise<Texture> {
	try {
		onProgress?.({
			progress: 0,
			isComplete: false,
			currentAsset: pathOrAlias
		});

		const texture = await Assets.load<Texture>(pathOrAlias, (progress) => {
			onProgress?.({
				progress,
				isComplete: false,
				currentAsset: pathOrAlias
			});
		});

		onProgress?.({
			progress: 1,
			isComplete: true
		});

		return texture;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : 'Failed to load texture';
		onProgress?.({
			progress: 0,
			isComplete: false,
			error: errorMessage
		});
		throw new Error(`Texture loading failed: ${errorMessage}`);
	}
}

/**
 * Gets an already-loaded asset from cache
 *
 * @param alias - The alias of the asset
 * @returns The cached asset or undefined if not loaded
 */
export function getAsset<T>(alias: string): T | undefined {
	return Assets.get<T>(alias);
}

/**
 * Checks if an asset is already loaded
 *
 * @param alias - The alias to check
 * @returns Whether the asset is loaded
 */
export function isAssetLoaded(alias: string): boolean {
	return Assets.get(alias) !== undefined;
}

/**
 * Unloads an asset and frees memory
 *
 * @param alias - The alias of the asset to unload
 */
export async function unloadAsset(alias: string): Promise<void> {
	await Assets.unload(alias);
}

/**
 * Unloads all game assets
 */
export async function unloadAllGameAssets(): Promise<void> {
	const aliases = Object.values(ASSET_ALIASES);
	for (const alias of aliases) {
		if (isAssetLoaded(alias)) {
			await Assets.unload(alias);
		}
	}
}

/**
 * Creates a sprite from the board texture
 *
 * @returns A new Sprite with the board texture
 * @throws Error if board texture is not loaded
 */
export function createBoardSprite(): Sprite {
	const texture = Assets.get<Texture>(ASSET_ALIASES.BOARD);
	if (!texture) {
		throw new Error('Board texture not loaded. Call loadGameAssets() first.');
	}

	const sprite = new Sprite(texture);
	sprite.label = 'board';

	return sprite;
}

/**
 * Preloads assets in the background without blocking
 *
 * @param aliases - Asset aliases to preload
 */
export function backgroundLoadAssets(aliases: string[]): void {
	Assets.backgroundLoad(aliases);
}
