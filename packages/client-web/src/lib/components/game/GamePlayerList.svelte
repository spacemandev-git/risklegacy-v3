<script lang="ts">
	import type { PublicPlayerState } from '@risklegacy/shared';
	import { FACTION_COLORS } from '$lib/constants.js';

	interface Props {
		players: PublicPlayerState[];
		currentPlayerId: string;
		myPlayerId?: string;
	}

	let { players, currentPlayerId, myPlayerId }: Props = $props();

	// Sort players by turn order
	let sortedPlayers = $derived([...players].sort((a, b) => a.turnOrder - b.turnOrder));

	function getFactionColor(factionId: string): string {
		return FACTION_COLORS[factionId as keyof typeof FACTION_COLORS] || '#6b7280';
	}
</script>

<div class="card p-4">
	<h3 class="heading-display text-sm text-gray-400 mb-3">Players</h3>

	<div class="space-y-2">
		{#each sortedPlayers as player}
			{@const isCurrentTurn = player.playerId === currentPlayerId}
			{@const isMe = player.playerId === myPlayerId}
			{@const factionColor = getFactionColor(player.faction?.id || '')}

			<div
				class="flex items-center justify-between p-2 rounded-lg transition-all"
				class:bg-gray-700={isCurrentTurn}
				class:bg-gray-800={!isCurrentTurn}
				class:opacity-50={player.isEliminated}
				style="border-left: 3px solid {factionColor}"
			>
				<div class="flex items-center gap-3">
					<!-- Turn indicator -->
					<div
						class="w-2 h-2 rounded-full"
						class:bg-risk-gold-500={isCurrentTurn}
						class:animate-pulse={isCurrentTurn}
						class:bg-transparent={!isCurrentTurn}
					></div>

					<!-- Player info -->
					<div>
						<div class="flex items-center gap-2">
							<span class="font-medium" style="color: {factionColor}">
								{player.username}
							</span>
							{#if isMe}
								<span class="text-xs text-gray-500">(You)</span>
							{/if}
							{#if player.isEliminated}
								<span class="text-xs text-risk-red-400">☠️ Eliminated</span>
							{/if}
						</div>
						<div class="text-xs text-gray-500">
							{player.faction?.name || 'No Faction'}
						</div>
					</div>
				</div>

				<!-- Player stats -->
				<div class="flex items-center gap-4 text-sm">
					<!-- Stars -->
					<div class="flex items-center gap-1" title="Stars">
						<span class="text-risk-gold-400">⭐</span>
						<span class="text-gray-300">{player.stars}</span>
					</div>

					<!-- Cards -->
					<div class="flex items-center gap-1" title="Territory Cards">
						<span class="text-gray-400">🃏</span>
						<span class="text-gray-300">{player.cardCount}</span>
					</div>

					<!-- Missiles -->
					{#if player.missiles > 0}
						<div class="flex items-center gap-1" title="Missiles">
							<span class="text-risk-red-400">🚀</span>
							<span class="text-gray-300">{player.missiles}</span>
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>
</div>
