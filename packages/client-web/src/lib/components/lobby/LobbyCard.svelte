<script lang="ts">
	import type { LobbySummary } from '@risklegacy/shared';

	interface Props {
		lobby: LobbySummary;
		onJoin: () => void;
		onSpectate?: () => void;
		isJoining?: boolean;
	}

	let { lobby, onJoin, onSpectate, isJoining = false }: Props = $props();

	let isFull = $derived(lobby.playerCount >= lobby.maxPlayers);
</script>

<div class="card p-4 hover:border-risk-blue-600 transition-colors">
	<div class="flex items-center justify-between">
		<div class="flex items-center gap-4">
			<div class="text-2xl">
				{#if lobby.status === 'in_game'}
					⚔️
				{:else if lobby.status === 'starting'}
					⏳
				{:else}
					🎮
				{/if}
			</div>
			<div>
				<h3 class="font-semibold text-lg">{lobby.hostUsername}'s Game</h3>
				<p class="text-gray-400 text-sm">
					Campaign: {lobby.campaignName}
				</p>
			</div>
		</div>

		<div class="flex items-center gap-6">
			<!-- Player count -->
			<div class="text-center">
				<span
					class="text-2xl font-bold"
					class:text-risk-blue-400={!isFull}
					class:text-risk-red-400={isFull}
				>
					{lobby.playerCount}/{lobby.maxPlayers}
				</span>
				<p class="text-gray-500 text-xs">Players</p>
			</div>

			<!-- Spectators -->
			{#if lobby.spectatorCount > 0}
				<div class="text-center">
					<span class="text-xl text-gray-400">{lobby.spectatorCount}</span>
					<p class="text-gray-500 text-xs">Watching</p>
				</div>
			{/if}

			<!-- Status badge -->
			<span
				class="px-3 py-1 rounded-full text-xs font-semibold"
				class:bg-green-900={lobby.status === 'waiting'}
				class:text-green-300={lobby.status === 'waiting'}
				class:bg-yellow-900={lobby.status === 'starting'}
				class:text-yellow-300={lobby.status === 'starting'}
				class:bg-red-900={lobby.status === 'in_game'}
				class:text-red-300={lobby.status === 'in_game'}
			>
				{#if lobby.status === 'waiting'}
					Waiting
				{:else if lobby.status === 'starting'}
					Starting
				{:else}
					In Game
				{/if}
			</span>

			<!-- Actions -->
			<div class="flex gap-2">
				{#if lobby.status === 'waiting' && !isFull}
					<button class="btn-primary text-sm" onclick={onJoin} disabled={isJoining}>
						{isJoining ? 'Joining...' : 'Join'}
					</button>
				{/if}
				{#if onSpectate && lobby.spectatorCount < 10}
					<button class="btn-secondary text-sm" onclick={onSpectate} disabled={isJoining}>
						Watch
					</button>
				{/if}
			</div>
		</div>
	</div>
</div>
