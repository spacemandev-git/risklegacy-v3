<script lang="ts">
	import { onMount } from 'svelte';
	import type { ViewportState, TerritoryState } from '$lib/types.js';
	import type { LoadingProgress } from '$lib/pixi/assets.js';
	import type { Application } from 'pixi.js';
	import type { Viewport } from '$lib/pixi/viewport.js';
	import { createPixiApp, destroyPixiApp } from '$lib/pixi/setup.js';
	import { createViewport, type ViewportOptions } from '$lib/pixi/viewport.js';
	import { loadGameAssets, unloadAllGameAssets } from '$lib/pixi/assets.js';
	import {
		createBoardRenderer,
		type BoardRenderer,
		type TerritoryEvent,
		type HighlightMode,
		TERRITORY_POSITIONS
	} from '$lib/pixi/board/index.js';
	import { BOARD_WIDTH, BOARD_HEIGHT, PLAYER_COLORS } from '$lib/constants.js';

	// Component state
	let containerElement: HTMLDivElement | undefined = $state();
	let app: Application | null = $state(null);
	let viewport: Viewport | null = $state(null);
	let boardRenderer: BoardRenderer | null = $state(null);

	// Viewport state for debugging display
	let viewportState: ViewportState = $state({
		x: 0,
		y: 0,
		scale: 1,
		isDragging: false
	});

	// Loading state
	let loadingProgress: LoadingProgress | null = $state(null);
	let isReady = $state(false);
	let loadError: string | null = $state(null);

	// Territory interaction state
	let hoveredTerritory: string | null = $state(null);
	let selectedTerritory: string | null = $state(null);
	let lastClickedTerritory: string | null = $state(null);

	// Demo mode state
	let demoMode: 'none' | 'troops' | 'highlights' | 'markers' = $state('none');

	// Event handlers
	function handleViewportChange(state: ViewportState): void {
		viewportState = state;
	}

	function handleLoadingProgress(progress: LoadingProgress): void {
		loadingProgress = progress;
	}

	function handleTerritoryEvent(event: TerritoryEvent): void {
		switch (event.type) {
			case 'hover':
				hoveredTerritory = event.territoryId;
				break;
			case 'click':
				lastClickedTerritory = event.territoryId;
				// Toggle selection
				if (selectedTerritory === event.territoryId) {
					selectedTerritory = null;
					boardRenderer?.clearAllHighlights();
				} else {
					selectedTerritory = event.territoryId;
					boardRenderer?.setTerritoryHighlight(event.territoryId, 'selected');
				}
				break;
			case 'rightclick':
				console.log('Right clicked:', event.territoryId);
				break;
		}
	}

	// Initialize PixiJS and board renderer
	async function initPixi(): Promise<void> {
		if (!containerElement) return;

		try {
			isReady = false;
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

			// Create board renderer
			const renderer = createBoardRenderer(pixiApp, {
				onTerritoryEvent: handleTerritoryEvent,
				debug: false
			});
			await renderer.initialize();
			boardRenderer = renderer;

			// Add board renderer to viewport
			pixiViewport.content.addChild(renderer.container);

			// Fit board to screen initially
			pixiViewport.fitToScreen();

			isReady = true;
		} catch (error) {
			const err = error instanceof Error ? error : new Error('Failed to initialize');
			loadError = err.message;
			console.error('PixiJS error:', err);
		}
	}

	// Control functions
	function handleFitToScreen(): void {
		viewport?.fitToScreen();
	}

	function handleCenterViewport(): void {
		viewport?.centerViewport();
	}

	function handleZoomIn(): void {
		viewport?.setScale(viewportState.scale * 1.25);
	}

	function handleZoomOut(): void {
		viewport?.setScale(viewportState.scale * 0.8);
	}

	function handleResetZoom(): void {
		viewport?.setScale(1);
	}

	// Demo functions
	function loadDemoTroops(): void {
		if (!boardRenderer) return;

		demoMode = 'troops';

		// Create demo territory states with random troops
		const territories = new Map<string, TerritoryState>();
		const playerIds = ['player-1', 'player-2', 'player-3', 'player-4'];

		// Set player colors
		boardRenderer.setPlayerColors(
			playerIds.map((id, i) => ({
				playerId: id,
				color: PLAYER_COLORS[i]
			}))
		);

		// Assign territories to players with random troops
		for (const config of TERRITORY_POSITIONS) {
			const playerIndex = Math.floor(Math.random() * playerIds.length);
			const troops = Math.floor(Math.random() * 10) + 1;

			territories.set(config.id, {
				territoryId: config.id,
				owner: playerIds[playerIndex],
				troops
			});
		}

		boardRenderer.updateState(territories);
	}

	function loadDemoHighlights(): void {
		if (!boardRenderer) return;

		demoMode = 'highlights';

		// Clear existing state and show highlight modes
		const highlights = new Map<string, HighlightMode>();

		// Pick some territories to demonstrate each highlight mode
		highlights.set('north-america-alaska', 'attack-source');
		highlights.set('asia-kamchatka', 'valid-target');
		highlights.set('north-america-northwest-territory', 'valid-target');

		highlights.set('europe-russia', 'selected');
		highlights.set('asia-ural', 'maneuver-target');
		highlights.set('asia-afghanistan', 'maneuver-target');

		boardRenderer.setMultipleTerritoryHighlights(highlights);
	}

	function loadDemoMarkers(): void {
		if (!boardRenderer) return;

		demoMode = 'markers';

		// Create demo territory states with cities, scars, and HQs
		const territories = new Map<string, TerritoryState>();
		const playerIds = ['player-1', 'player-2'];

		// Set player colors
		boardRenderer.setPlayerColors(
			playerIds.map((id, i) => ({
				playerId: id,
				color: PLAYER_COLORS[i]
			}))
		);

		// Territory with minor city
		territories.set('europe-western-europe', {
			territoryId: 'europe-western-europe',
			owner: playerIds[0],
			troops: 5,
			city: { type: 'minor', name: 'Paris', population: 1 }
		});

		// Territory with major city
		territories.set('north-america-eastern-united-states', {
			territoryId: 'north-america-eastern-united-states',
			owner: playerIds[0],
			troops: 8,
			city: { type: 'major', name: 'New York', population: 2 }
		});

		// Territory with HQ
		territories.set('asia-china', {
			territoryId: 'asia-china',
			owner: playerIds[1],
			troops: 10,
			hq: { owner: playerIds[1], isStartingHq: true }
		});

		// Territory with scar
		territories.set('africa-egypt', {
			territoryId: 'africa-egypt',
			owner: playerIds[1],
			troops: 3,
			scar: {
				id: 'bunker-1',
				name: 'Bunker',
				description: '+1 to defense',
				effect: { type: 'bunker' }
			}
		});

		// Some additional territories with troops
		territories.set('australia-eastern-australia', {
			territoryId: 'australia-eastern-australia',
			owner: playerIds[0],
			troops: 4
		});

		territories.set('south-america-brazil', {
			territoryId: 'south-america-brazil',
			owner: playerIds[1],
			troops: 6
		});

		boardRenderer.updateState(territories);
	}

	function clearDemo(): void {
		if (!boardRenderer) return;

		demoMode = 'none';
		boardRenderer.clearAllHighlights();
		boardRenderer.updateState(new Map());
		selectedTerritory = null;
	}

	// Cleanup
	function cleanup(): void {
		if (boardRenderer) {
			boardRenderer.destroy();
			boardRenderer = null;
		}
		if (viewport) {
			viewport.destroy();
			viewport = null;
		}
		if (app) {
			destroyPixiApp(app);
			app = null;
		}
		unloadAllGameAssets();
	}

	// Initialize on mount
	onMount(() => {
		const initTimeout = setTimeout(() => {
			initPixi();
		}, 0);

		return () => {
			clearTimeout(initTimeout);
			cleanup();
		};
	});
</script>

<svelte:head>
	<title>Board Renderer Test | Risk Legacy</title>
</svelte:head>

<div class="test-page">
	<header class="test-header">
		<h1>Board Renderer Test</h1>
		<p class="subtitle">Module 2.6 - Territory Interaction, Troops, and Markers</p>
	</header>

	<main class="test-content">
		<!-- Canvas container -->
		<div class="canvas-wrapper">
			<div
				bind:this={containerElement}
				class="pixi-canvas-container"
				role="application"
				aria-label="Game Board"
			>
				{#if !isReady && !loadError}
					<div class="loading-overlay">
						<div class="loading-content">
							<div class="loading-spinner"></div>
							<p class="loading-text">Loading game board...</p>
							{#if loadingProgress}
								<div class="progress-bar">
									<div class="progress-fill" style="width: {loadingProgress.progress * 100}%"></div>
								</div>
								<p class="progress-text">{Math.round((loadingProgress?.progress ?? 0) * 100)}%</p>
							{/if}
						</div>
					</div>
				{/if}

				{#if loadError}
					<div class="error-overlay">
						<div class="error-content">
							<p class="error-title">Failed to load game board</p>
							<p class="error-message">{loadError}</p>
							<button class="retry-button" onclick={() => initPixi()}>Retry</button>
						</div>
					</div>
				{/if}
			</div>
		</div>

		<!-- Controls panel -->
		<aside class="controls-panel">
			<section class="control-group">
				<h2>Demo Modes</h2>
				<div class="button-group">
					<button
						onclick={loadDemoTroops}
						disabled={!isReady}
						class={demoMode === 'troops' ? 'active' : ''}
					>
						🎲 Demo Troops
					</button>
					<button
						onclick={loadDemoHighlights}
						disabled={!isReady}
						class={demoMode === 'highlights' ? 'active' : ''}
					>
						✨ Demo Highlights
					</button>
					<button
						onclick={loadDemoMarkers}
						disabled={!isReady}
						class={demoMode === 'markers' ? 'active' : ''}
					>
						🏰 Demo Markers
					</button>
					<button onclick={clearDemo} disabled={!isReady || demoMode === 'none'}>
						🗑️ Clear Demo
					</button>
				</div>
			</section>

			<section class="control-group">
				<h2>Territory Interaction</h2>
				<div class="state-display">
					<div class="state-item">
						<span class="state-label">Hovered:</span>
						<span class="state-value territory-name">
							{hoveredTerritory ?? 'None'}
						</span>
					</div>
					<div class="state-item">
						<span class="state-label">Selected:</span>
						<span class="state-value territory-name {selectedTerritory ? 'selected' : ''}">
							{selectedTerritory ?? 'None'}
						</span>
					</div>
					<div class="state-item">
						<span class="state-label">Last Click:</span>
						<span class="state-value territory-name">
							{lastClickedTerritory ?? 'None'}
						</span>
					</div>
				</div>
			</section>

			<section class="control-group">
				<h2>Viewport Controls</h2>
				<div class="button-group">
					<button onclick={handleZoomIn} disabled={!isReady}>Zoom In (+)</button>
					<button onclick={handleZoomOut} disabled={!isReady}>Zoom Out (-)</button>
					<button onclick={handleResetZoom} disabled={!isReady}>Reset Zoom</button>
					<button onclick={handleFitToScreen} disabled={!isReady}>Fit to Screen</button>
					<button onclick={handleCenterViewport} disabled={!isReady}>Center</button>
				</div>
			</section>

			<section class="control-group">
				<h2>Viewport State</h2>
				<div class="state-display">
					<div class="state-item">
						<span class="state-label">Position:</span>
						<span class="state-value">
							({viewportState.x.toFixed(0)}, {viewportState.y.toFixed(0)})
						</span>
					</div>
					<div class="state-item">
						<span class="state-label">Scale:</span>
						<span class="state-value">{(viewportState.scale * 100).toFixed(0)}%</span>
					</div>
					<div class="state-item">
						<span class="state-label">Dragging:</span>
						<span class="state-value {viewportState.isDragging ? 'active' : ''}">
							{viewportState.isDragging ? 'Yes' : 'No'}
						</span>
					</div>
				</div>
			</section>

			<section class="control-group">
				<h2>Status</h2>
				<div class="status-display">
					{#if loadingProgress && !loadingProgress.isComplete && !loadingProgress.error}
						<div class="status-item loading">
							Loading: {Math.round(loadingProgress.progress * 100)}%
						</div>
					{:else if loadingProgress?.error}
						<div class="status-item error">
							Error: {loadingProgress.error}
						</div>
					{:else if isReady}
						<div class="status-item ready">
							✓ Ready
						</div>
					{/if}
				</div>
			</section>

			<section class="control-group">
				<h2>Instructions</h2>
				<ul class="instructions">
					<li><strong>Click:</strong> Select a territory</li>
					<li><strong>Pan:</strong> Drag the board (outside territories)</li>
					<li><strong>Zoom:</strong> Scroll wheel or pinch</li>
					<li><strong>Demo:</strong> Use buttons to see features</li>
				</ul>
			</section>
		</aside>
	</main>
</div>

<style>
	/* PixiJS Canvas Container Styles */
	.pixi-canvas-container {
		position: relative;
		width: 100%;
		height: 100%;
		min-height: 400px;
		overflow: hidden;
		background-color: #1a1a2e;
	}

	.pixi-canvas-container :global(canvas) {
		display: block;
		width: 100% !important;
		height: 100% !important;
		touch-action: none;
	}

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

	.error-title {
		color: #ef4444;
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

	/* Test Page Styles */
	.test-page {
		display: flex;
		flex-direction: column;
		height: 100vh;
		background-color: #0f0f1a;
		color: #e5e7eb;
	}

	.test-header {
		padding: 1rem 1.5rem;
		background-color: #1a1a2e;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.test-header h1 {
		font-size: 1.5rem;
		font-weight: 600;
		margin: 0;
		color: #fff;
	}

	.subtitle {
		font-size: 0.875rem;
		color: #9ca3af;
		margin: 0.25rem 0 0;
	}

	.test-content {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.canvas-wrapper {
		flex: 1;
		position: relative;
		min-width: 0;
	}

	.controls-panel {
		width: 280px;
		background-color: #1a1a2e;
		border-left: 1px solid rgba(255, 255, 255, 0.1);
		padding: 1rem;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.control-group h2 {
		font-size: 0.875rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #9ca3af;
		margin: 0 0 0.75rem;
	}

	.button-group {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.button-group button {
		padding: 0.625rem 1rem;
		background-color: #2563eb;
		color: white;
		border: none;
		border-radius: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 0.2s,
			opacity 0.2s;
	}

	.button-group button:hover:not(:disabled) {
		background-color: #1d4ed8;
	}

	.button-group button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.state-display {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.state-item {
		display: flex;
		justify-content: space-between;
		padding: 0.5rem;
		background-color: rgba(255, 255, 255, 0.05);
		border-radius: 0.25rem;
		font-size: 0.875rem;
	}

	.state-label {
		color: #9ca3af;
	}

	.state-value {
		font-family: monospace;
		color: #3b82f6;
	}

	.state-value.active {
		color: #22c55e;
	}

	.state-value.selected {
		color: #ffd700;
	}

	.state-value.territory-name {
		font-size: 0.75rem;
		word-break: break-word;
	}

	.button-group button.active {
		background-color: #059669;
		border: 2px solid #34d399;
	}

	.status-display {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.status-item {
		padding: 0.5rem 0.75rem;
		border-radius: 0.25rem;
		font-size: 0.875rem;
		font-weight: 500;
	}

	.status-item.loading {
		background-color: rgba(59, 130, 246, 0.2);
		color: #3b82f6;
	}

	.status-item.error {
		background-color: rgba(239, 68, 68, 0.2);
		color: #ef4444;
	}

	.status-item.ready {
		background-color: rgba(34, 197, 94, 0.2);
		color: #22c55e;
	}

	.instructions {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		font-size: 0.875rem;
	}

	.instructions li {
		padding: 0.5rem;
		background-color: rgba(255, 255, 255, 0.05);
		border-radius: 0.25rem;
	}

	.instructions strong {
		color: #3b82f6;
	}

	/* Responsive layout */
	@media (max-width: 768px) {
		.test-content {
			flex-direction: column;
		}

		.controls-panel {
			width: 100%;
			max-height: 40vh;
			border-left: none;
			border-top: 1px solid rgba(255, 255, 255, 0.1);
		}

		.canvas-wrapper {
			min-height: 300px;
		}
	}
</style>
