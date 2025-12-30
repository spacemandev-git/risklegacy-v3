<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { game } from '$lib/stores/game.js';
	import { spectator } from '$lib/stores/spectator.js';
	import { ws } from '$lib/ws/index.js';
	import PixiCanvas from '$lib/components/game/PixiCanvas.svelte';
	import TurnIndicator from '$lib/components/game/TurnIndicator.svelte';
	import GamePlayerList from '$lib/components/game/GamePlayerList.svelte';
	import { CombatModal } from '$lib/components/game/combat/index.js';

	// Get game ID from route
	let gameId = $derived($page.params.id || '');

	onMount(() => {
		if (!gameId) {
			goto('/lobbies');
			return;
		}

		// Join as spectator when connected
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

	// Following player info
	let followingInfo = $derived(() => {
		return spectator.followingPlayer;
	});
</script>

<svelte:head>
	<title>Spectating - Risk Legacy</title>
</svelte:head>

<div class="fixed inset-0 flex flex-col">
	{#if game.isLoading && !game.gameId}
		<!-- Loading state -->
		<div class="flex items-center justify-center h-full">
			<div class="text-center">
				<div class="w-12 h-12 border-4 border-risk-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
				<p class="text-gray-400">Joining as spectator...</p>
			</div>
		</div>
	{:else}
		<!-- Spectator UI -->
		<div class="flex-1 relative">
			<!-- PixiJS Canvas (full screen background) -->
			<div class="absolute inset-0">
				<PixiCanvas />
			</div>

			<!-- UI Overlay -->
			<div class="absolute inset-0 pointer-events-none">
				<!-- Top bar -->
				<div class="pointer-events-auto p-4 flex justify-between items-start">
					<!-- Spectator badge + Turn indicator -->
					<div class="space-y-2">
						<div class="bg-gray-800/80 backdrop-blur px-3 py-1 rounded-full text-sm text-gray-400 flex items-center gap-2">
							<span>👁️</span>
							<span>Spectating</span>
						</div>
						<TurnIndicator
							currentPlayerName={currentPlayerInfo()?.username || 'Unknown'}
							currentPlayerFaction={currentPlayerInfo()?.faction?.id}
							turnNumber={game.turnNumber}
							turnPhase={game.turnPhase}
							gamePhase={game.phase}
							isMyTurn={false}
						/>
					</div>

					<!-- Back button -->
					<button
						class="btn-secondary"
						onclick={() => goto('/lobbies')}
					>
						← Leave
					</button>
				</div>

				<!-- Right sidebar - Player list -->
				<div class="absolute right-4 top-24 w-64 pointer-events-auto space-y-4">
					<GamePlayerList
						players={game.allPlayers}
						currentPlayerId={game.currentPlayerId || ''}
					/>

					<!-- Spectator controls -->
					<div class="card p-4">
						<h3 class="heading-display text-sm text-gray-400 mb-3">Spectator Controls</h3>

						<div class="space-y-3">
							<!-- Auto-follow toggle -->
							<label class="flex items-center gap-2 text-sm cursor-pointer">
								<input
									type="checkbox"
									class="w-4 h-4 rounded"
									checked={spectator.autoFollowCurrentPlayer}
									onchange={() => spectator.toggleAutoFollow()}
								/>
								<span class="text-gray-300">Auto-follow current player</span>
							</label>

							<!-- Following indicator -->
							{#if followingInfo()}
								<div class="text-sm text-gray-400">
									Following: <span class="text-risk-blue-400">{followingInfo()?.username}</span>
								</div>
							{/if}

							<!-- Player follow buttons -->
							<div class="space-y-1">
								{#each game.allPlayers as player}
									<button
										class="w-full text-left px-2 py-1 rounded text-sm transition-colors"
										class:bg-risk-blue-900={spectator.followingPlayerId === player.playerId}
										class:text-risk-blue-300={spectator.followingPlayerId === player.playerId}
										class:bg-gray-700={spectator.followingPlayerId !== player.playerId}
										class:text-gray-300={spectator.followingPlayerId !== player.playerId}
										onclick={() => spectator.followPlayer(player.playerId)}
									>
										{player.username}
									</button>
								{/each}
							</div>
						</div>
					</div>
				</div>

				<!-- Bottom info bar -->
				<div class="absolute bottom-4 left-1/2 transform -translate-x-1/2 pointer-events-auto">
					<div class="bg-gray-800/80 backdrop-blur px-6 py-3 rounded-xl text-center">
						<p class="text-gray-400 text-sm">
							{game.allPlayers.length} players • Turn {game.turnNumber}
						</p>
					</div>
				</div>
			</div>
		</div>

		<!-- Combat Modal (spectator view) -->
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
				isAttacker={false}
				isDefender={false}
				maxAttackerDice={maxAttackDice}
				maxDefenderDice={maxDefendDice}
				onAttack={() => {}}
				onDefend={() => {}}
				onRetreat={() => {}}
				onClose={() => {}}
			/>
		{/if}

		<!-- Victory screen -->
		{#if game.winner}
			<div class="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
				<div class="card p-12 text-center max-w-lg">
					<div class="text-6xl mb-4">🏆</div>
					<h1 class="heading-display text-4xl text-risk-gold-400 mb-4">Game Over!</h1>
					<p class="text-xl text-gray-300 mb-8">
						{game.allPlayers.find(p => p.playerId === game.winner)?.username || 'A player'} has won!
					</p>
					<button class="btn-secondary text-lg px-8 py-3" onclick={() => goto('/lobbies')}>
						Return to Lobbies
					</button>
				</div>
			</div>
		{/if}
	{/if}
</div>
