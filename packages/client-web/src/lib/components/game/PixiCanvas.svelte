<script lang="ts">
	import { onMount } from 'svelte';
	import type { Application, Container } from 'pixi.js';
	import { createPixiApp, destroyPixiApp } from '$lib/pixi/setup.js';
	import { Viewport, createViewport, type ViewportOptions } from '$lib/pixi/viewport.js';
	import {
		loadGameAssets,
		createBoardSprite,
		unloadAllGameAssets,
		type LoadingProgress
	} from '$lib/pixi/assets.js';
	import type { ViewportState } from '$lib/types.js';
	import { BOARD_WIDTH, BOARD_HEIGHT } from '$lib/constants.js';

	/**
	 * Props for the PixiCanvas component
	 */
	interface Props {
		/** Callback when viewport state changes */
		onViewportChange?: (state: ViewportState) => void;
		/** Callback when loading progress updates */
		onLoadingProgress?: (progress: LoadingProgress) => void;
		/** Callback when PixiJS app is ready */
		onReady?: (app: Application, viewport: Viewport) => void;
		/** Callback on error */
		onError?: (error: Error) => void;
		/** Additional CSS classes for the container */
		class?: string;
	}

	let {
		onViewportChange,
		onLoadingProgress,
		onReady,
		onError,
		class: className = ''
	}: Props = $props();

	// Component state
	let containerElement: HTMLDivElement | undefined = $state();
	let app: Application | null = $state(null);
	let viewport: Viewport | null = $state(null);

	// Loading state
	let isLoading = $state(true);
	let loadingProgress = $state(0);
	let loadError: string | null = $state(null);

	// Viewport state (exposed for parent components)
	let viewportState: ViewportState = $state({
		x: 0,
		y: 0,
		scale: 1,
		isDragging: false
	});



	/**
	 * Handles viewport state changes from the Viewport class
	 */
	function handleViewportChange(state: ViewportState): void {
		viewportState = state;
		onViewportChange?.(state);
	}

	/**
	 * Handles loading progress updates
	 */
	function handleLoadingProgress(progress: LoadingProgress): void {
		loadingProgress = progress.progress;
		if (progress.error) {
			loadError = progress.error;
		}
		onLoadingProgress?.(progress);
	}

	/**
	 * Initializes the PixiJS application and viewport
	 */
	async function initPixi(): Promise<void> {
		if (!containerElement) return;

		try {
			isLoading = true;
			loadError = null;

			// Create PixiJS application
			const pixiApp = await createPixiApp(containerElement, {
				backgroundColor: 0x1a1a2e,
				antialias: true
			});

			app = pixiApp;

			// Load game assets
			await loadGameAssets(handleLoadingProgress);

			// Create viewport with pan/zoom controls
			const viewportOptions: ViewportOptions = {
				contentWidth: BOARD_WIDTH,
				contentHeight: BOARD_HEIGHT,
				onViewportChange: handleViewportChange
			};

			const pixiViewport = createViewport(pixiApp, viewportOptions);
			viewport = pixiViewport;

			// Add board sprite to viewport
			const boardSprite = createBoardSprite();
			pixiViewport.content.addChild(boardSprite);

			// Fit board to screen initially
			pixiViewport.fitToScreen();

			isLoading = false;

			// Notify parent that everything is ready
			onReady?.(pixiApp, pixiViewport);
		} catch (error) {
			const err = error instanceof Error ? error : new Error('Failed to initialize PixiJS');
			loadError = err.message;
			isLoading = false;
			onError?.(err);
		}
	}

	/**
	 * Handles window resize events
	 */
	function handleResize(): void {
		if (!app || !viewport) return;

		// PixiJS handles resize automatically if resizeTo is set
		// But we may need to re-constrain the viewport
		viewport.fitToScreen();
	}

	/**
	 * Cleans up PixiJS resources
	 */
	function cleanup(): void {
		if (viewport) {
			viewport.destroy();
			viewport = null;
		}

		if (app) {
			destroyPixiApp(app);
			app = null;
		}

		// Unload assets to free memory
		unloadAllGameAssets();
	}

	// Initialize on mount
	onMount(() => {
		// Delay initialization slightly to ensure container is in the DOM
		const initTimeout = setTimeout(() => {
			initPixi();
		}, 0);

		// Add resize listener
		window.addEventListener('resize', handleResize);

		// Cleanup on unmount
		return () => {
			clearTimeout(initTimeout);
			window.removeEventListener('resize', handleResize);
			cleanup();
		};
	});

	// Expose viewport controls via bindable getter functions
	export function getViewportState(): ViewportState {
		return viewportState;
	}

	export function centerViewport(): void {
		viewport?.centerViewport();
	}

	export function setViewportScale(scale: number): void {
		viewport?.setScale(scale);
	}

	export function fitToScreen(): void {
		viewport?.fitToScreen();
	}

	export function getApp(): Application | null {
		return app;
	}

	export function getViewport(): Viewport | null {
		return viewport;
	}

	export function getContent(): Container | null {
		return viewport?.content ?? null;
	}
</script>

<div
	bind:this={containerElement}
	class="pixi-canvas-container {className}"
	role="application"
	aria-label="Game Board"
>
	{#if isLoading}
		<div class="loading-overlay">
			<div class="loading-content">
				<div class="loading-spinner"></div>
				<p class="loading-text">Loading game board...</p>
				<div class="progress-bar">
					<div class="progress-fill" style="width: {loadingProgress * 100}%"></div>
				</div>
				<p class="progress-text">{Math.round(loadingProgress * 100)}%</p>
			</div>
		</div>
	{/if}

	{#if loadError}
		<div class="error-overlay">
			<div class="error-content">
				<svg
					class="error-icon"
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				>
					<circle cx="12" cy="12" r="10"></circle>
					<line x1="12" y1="8" x2="12" y2="12"></line>
					<line x1="12" y1="16" x2="12.01" y2="16"></line>
				</svg>
				<p class="error-title">Failed to load game board</p>
				<p class="error-message">{loadError}</p>
				<button class="retry-button" onclick={() => initPixi()}>Retry</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.pixi-canvas-container {
		position: relative;
		width: 100%;
		height: 100%;
		min-height: 400px;
		overflow: hidden;
		background-color: #1a1a2e;
	}

	/* Ensure PixiJS canvas fills container */
	.pixi-canvas-container :global(canvas) {
		display: block;
		width: 100% !important;
		height: 100% !important;
		touch-action: none;
	}

	/* Loading overlay */
	.loading-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #1a1a2e;
		z-index: 10;
	}

	.loading-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 2rem;
	}

	.loading-spinner {
		width: 48px;
		height: 48px;
		border: 4px solid rgba(255, 255, 255, 0.1);
		border-top-color: #3b82f6;
		border-radius: 50%;
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	.loading-text {
		color: #e5e7eb;
		font-size: 1rem;
		margin: 0;
	}

	.progress-bar {
		width: 200px;
		height: 8px;
		background-color: rgba(255, 255, 255, 0.1);
		border-radius: 4px;
		overflow: hidden;
	}

	.progress-fill {
		height: 100%;
		background-color: #3b82f6;
		transition: width 0.2s ease;
	}

	.progress-text {
		color: #9ca3af;
		font-size: 0.875rem;
		margin: 0;
	}

	/* Error overlay */
	.error-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #1a1a2e;
		z-index: 10;
	}

	.error-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 2rem;
		text-align: center;
		max-width: 400px;
	}

	.error-icon {
		width: 48px;
		height: 48px;
		color: #ef4444;
	}

	.error-title {
		color: #e5e7eb;
		font-size: 1.25rem;
		font-weight: 600;
		margin: 0;
	}

	.error-message {
		color: #9ca3af;
		font-size: 0.875rem;
		margin: 0;
	}

	.retry-button {
		padding: 0.5rem 1.5rem;
		background-color: #3b82f6;
		color: white;
		border: none;
		border-radius: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 0.2s,
			transform 0.1s;
	}

	.retry-button:hover {
		background-color: #2563eb;
	}

	.retry-button:active {
		transform: scale(0.98);
	}
</style>
