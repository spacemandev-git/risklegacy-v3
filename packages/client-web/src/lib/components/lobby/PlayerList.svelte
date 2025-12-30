<script lang="ts">
	import type { LobbyPlayer } from '@risklegacy/shared';

	interface Props {
		players: readonly LobbyPlayer[];
		spectators: readonly LobbyPlayer[];
		hostId: string;
		currentUserId?: string;
		isHost: boolean;
		onKick?: (playerId: string) => void;
	}

	let { players, spectators, hostId: _hostId, currentUserId, isHost, onKick }: Props = $props();
	// hostId is available via player.isHost property, but we receive it for type safety
	void _hostId;
</script>

<div class="space-y-4">
	<!-- Players Section -->
	<div>
		<h3 class="heading-display text-sm text-gray-400 mb-2">Players ({players.length})</h3>
		<div class="space-y-2">
			{#each players as player}
				<div
					class="flex items-center justify-between p-2 rounded-lg"
					class:bg-gray-700={player.id === currentUserId}
					class:bg-gray-800={player.id !== currentUserId}
				>
					<div class="flex items-center gap-3">
						<!-- Ready indicator -->
						<span
							class="w-3 h-3 rounded-full"
							class:bg-green-500={player.isReady}
							class:bg-gray-600={!player.isReady}
							title={player.isReady ? 'Ready' : 'Not Ready'}
						></span>

						<!-- Player info -->
						<div>
							<div class="flex items-center gap-2">
								<span class="font-medium">{player.username}</span>
								{#if player.isHost}
									<span
										class="px-1.5 py-0.5 bg-risk-gold-900/50 text-risk-gold-400 text-xs rounded"
									>
										Host
									</span>
								{/if}
								{#if player.id === currentUserId}
									<span class="text-gray-500 text-xs">(You)</span>
								{/if}
							</div>
						</div>
					</div>

					<!-- Kick button (host only, can't kick self) -->
					{#if isHost && player.id !== currentUserId && onKick}
						<button
							class="text-risk-red-400 hover:text-risk-red-300 text-sm px-2 py-1"
							onclick={() => onKick(player.id)}
							title="Kick player"
						>
							✕
						</button>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- Spectators Section -->
	{#if spectators.length > 0}
		<div>
			<h3 class="heading-display text-sm text-gray-400 mb-2">Spectators ({spectators.length})</h3>
			<div class="space-y-1">
				{#each spectators as spectator}
					<div class="flex items-center justify-between p-2 bg-gray-800/50 rounded-lg text-sm">
						<div class="flex items-center gap-2">
							<span class="text-gray-500">👁️</span>
							<span class="text-gray-400">{spectator.username}</span>
							{#if spectator.id === currentUserId}
								<span class="text-gray-500 text-xs">(You)</span>
							{/if}
						</div>

						{#if isHost && spectator.id !== currentUserId && onKick}
							<button
								class="text-gray-500 hover:text-risk-red-400 text-xs"
								onclick={() => onKick(spectator.id)}
							>
								✕
							</button>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}
</div>
