<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { game } from '$lib/stores/game.js';
	import { auth } from '$lib/stores/auth.js';
	import { ws } from '$lib/ws/index.js';
	import PixiCanvas from '$lib/components/game/PixiCanvas.svelte';
	import TurnIndicator from '$lib/components/game/TurnIndicator.svelte';
	import GamePlayerList from '$lib/components/game/GamePlayerList.svelte';
	import ActionBar from '$lib/components/game/ActionBar.svelte';
	import { CombatModal } from '$lib/components/game/combat/index.js';
	import type { GameAction } from '@risklegacy/shared';

	// Get game ID from route
	let gameId = $derived($page.params.id || '');

	// Check if user should be here
	onMount(() => {
		if (!gameId) {
			goto('/lobbies');
			return;
		}

		if (!auth.isAuthenticated) {
			goto(`/login?returnUrl=/game/${gameId}`);
			return;
		}

		// Join the game when connected
		if (ws.isConnected) {
			game.joinGame(gameId);
		} else {
			const unsub = ws.onEvent((event) => {
				if (event.type === 'connected') {
					game.joinGame(gameId);
					unsub();
				}
			});
		}
	});

	onDestroy(() => {
		game.leaveGame();
	});

	// Current player info
	let currentPlayerInfo = $derived(() => {
		const currentId = game.currentPlayerId;
		if (!currentId) return null;
		return game.allPlayers.find((p) => p.playerId === currentId);
	});

	// Handle game actions
	function handleAction(action: GameAction) {
		game.sendAction(action);
	}

	// Handle territory click from board (used via board renderer callback)
	function _handleTerritoryClick(territoryId: string) {
		game.selectTerritory(territoryId);

		// If we have both source and target, perform action based on phase
		if (game.selectedTerritory && game.targetTerritory) {
			if (game.turnPhase === 'attack') {
				// Open attack UI - for now just log
				console.log('Attack from', game.selectedTerritory, 'to', game.targetTerritory);
			} else if (game.turnPhase === 'maneuver') {
				console.log('Maneuver from', game.selectedTerritory, 'to', game.targetTerritory);
			}
		}
	}
	// Placeholder for board integration
	void _handleTerritoryClick;

	// Handle victory
	let showVictory = $derived(game.winner !== null);
</script>

<svelte:head>
	<title>Game - Risk Legacy</title>
</svelte:head>

<div class="fixed inset-0 flex flex-col">
	{#if game.isLoading && !game.gameId}
		<!-- Loading state -->
		<div class="flex items-center justify-center h-full">
			<div class="text-center">
				<div class="w-12 h-12 border-4 border-risk-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
				<p class="text-gray-400">Loading game...</p>
			</div>
		</div>
	{:else if game.error}
		<!-- Error state -->
		<div class="flex items-center justify-center h-full">
			<div class="card p-8 text-center max-w-md">
				<div class="text-4xl mb-4">⚠️</div>
				<p class="text-risk-red-400 mb-4">{game.error}</p>
				<div class="flex gap-4 justify-center">
					<button class="btn-secondary" onclick={() => game.clearError()}>
						Dismiss
					</button>
					<button class="btn-primary" onclick={() => game.refreshState()}>
						Retry
					</button>
				</div>
			</div>
		</div>
	{:else}
		<!-- Game UI -->
		<div class="flex-1 relative">
			<!-- PixiJS Canvas (full screen background) -->
			<div class="absolute inset-0">
				<PixiCanvas />
			</div>

			<!-- UI Overlay -->
			<div class="absolute inset-0 pointer-events-none">
				<!-- Top bar -->
				<div class="pointer-events-auto p-4 flex justify-between items-start">
					<!-- Turn indicator -->
					<TurnIndicator
						currentPlayerName={currentPlayerInfo()?.username || 'Unknown'}
						currentPlayerFaction={currentPlayerInfo()?.faction?.id}
						turnNumber={game.turnNumber}
						turnPhase={game.turnPhase}
						gamePhase={game.phase}
						isMyTurn={game.isMyTurn}
					/>

					<!-- Back button -->
					<button
						class="btn-secondary"
						onclick={() => goto('/lobbies')}
					>
						← Leave Game
					</button>
				</div>

				<!-- Right sidebar - Player list -->
				<div class="absolute right-4 top-24 w-64 pointer-events-auto">
					<GamePlayerList
						players={game.allPlayers}
						currentPlayerId={game.currentPlayerId || ''}
						myPlayerId={game.myPlayerId || undefined}
					/>
				</div>

				<!-- Bottom bar - Actions -->
				{#if game.isMyTurn}
					<div class="absolute bottom-4 left-1/2 transform -translate-x-1/2 pointer-events-auto">
						<ActionBar
							turnPhase={game.turnPhase}
							isMyTurn={game.isMyTurn}
							validActions={game.validActions}
							troopsToPlace={game.troopsToPlace}
							selectedTerritory={game.selectedTerritory}
							onAction={handleAction}
						/>
					</div>
				{/if}
			</div>
		</div>

		<!-- Combat Modal -->
		{#if game.isCombatActive && game.combat}
			{@const attackerInfo = game.allPlayers.find(p => p.playerId === game.combat?.attackerId)}
			{@const defenderInfo = game.allPlayers.find(p => p.playerId === game.combat?.defenderId)}
			{@const maxAttackDice = Math.min(3, game.combat.attackerTroops - 1) as 1 | 2 | 3}
			{@const maxDefendDice = Math.min(2, game.combat.defenderTroops) as 1 | 2}
			<CombatModal
				combat={game.combat}
				attackerTerritory={{ id: game.combat.attackingFrom, name: game.combat.attackingFrom }}
				defenderTerritory={{ id: game.combat.defending, name: game.combat.defending }}
				attackerPlayer={{
					id: game.combat.attackerId,
					name: attackerInfo?.username || 'Attacker',
					color: attackerInfo?.color || '#ef4444',
					faction: attackerInfo?.faction?.name,
					missiles: attackerInfo?.missiles
				}}
				defenderPlayer={{
					id: game.combat.defenderId,
					name: defenderInfo?.username || 'Defender',
					color: defenderInfo?.color || '#3b82f6',
					faction: defenderInfo?.faction?.name,
					missiles: defenderInfo?.missiles
				}}
				isAttacker={game.myPlayerId === game.combat.attackerId}
				isDefender={game.myPlayerId === game.combat.defenderId}
				maxAttackerDice={maxAttackDice}
				maxDefenderDice={maxDefendDice}
				onAttack={(count) => ws.send('SELECT_DICE', { count })}
				onDefend={(count) => ws.send('SELECT_DICE', { count })}
				onRetreat={() => ws.send('CONTINUE_ATTACK', { continue: false })}
				onUseMissile={(target) => ws.send('GAME_ACTION', { action: { type: 'use_missile', target } })}
				onClose={() => {}}
			/>
		{/if}

		<!-- Victory screen -->
		{#if showVictory}
			<div class="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
				<div class="card p-12 text-center max-w-lg">
					<div class="text-6xl mb-4">🏆</div>
					<h1 class="heading-display text-4xl text-risk-gold-400 mb-4">Victory!</h1>
					<p class="text-xl text-gray-300 mb-8">
						{game.allPlayers.find(p => p.playerId === game.winner)?.username || 'A player'} has won the game!
					</p>
					<button class="btn-gold text-lg px-8 py-3" onclick={() => goto('/lobbies')}>
						Return to Lobbies
					</button>
				</div>
			</div>
		{/if}
	{/if}
</div>
