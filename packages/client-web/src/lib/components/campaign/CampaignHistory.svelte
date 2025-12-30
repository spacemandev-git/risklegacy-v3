<script lang="ts">
	import { fly } from 'svelte/transition';

	interface GameRecord {
		id: string;
		gameNumber: number;
		playedAt: string;
		duration: number; // minutes
		winner: {
			id: string;
			username: string;
			color: string;
			faction?: { id: string; name: string };
		};
		players: {
			id: string;
			username: string;
			color: string;
			stars: number;
			territoriesControlled: number;
		}[];
		modifications: {
			type: string;
			name: string;
			territoryId: string;
			territoryName: string;
		}[];
		packsUnlocked: string[];
	}

	interface Props {
		/** Game history records */
		games: GameRecord[];
		/** Callback when clicking a game */
		onSelectGame?: (gameId: string) => void;
	}

	let {
		games,
		onSelectGame = () => {}
	}: Props = $props();

	function formatDate(dateStr: string): string {
		const date = new Date(dateStr);
		return date.toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
	}

	function formatDuration(minutes: number): string {
		const hours = Math.floor(minutes / 60);
		const mins = minutes % 60;
		if (hours > 0) {
			return `${hours}h ${mins}m`;
		}
		return `${mins}m`;
	}

	// Sort games by game number (newest first)
	let sortedGames = $derived([...games].sort((a, b) => b.gameNumber - a.gameNumber));
</script>

<div class="space-y-4">
	<h3 class="heading-display text-xl text-gray-300">Game History</h3>

	{#if games.length === 0}
		<div class="text-center py-12 text-gray-400">
			<div class="text-4xl mb-4">🎮</div>
			<p>No games played yet</p>
			<p class="text-sm mt-1">Start a game to begin your legacy!</p>
		</div>
	{:else}
		<div class="space-y-3">
			{#each sortedGames as game, i}
				<button
					class="card p-4 w-full text-left hover:ring-2 hover:ring-risk-blue-500/50 transition-all"
					onclick={() => onSelectGame(game.id)}
					in:fly={{ x: -20, duration: 200, delay: i * 30 }}
				>
					<div class="flex items-start justify-between">
						<!-- Left side - Game info -->
						<div>
							<div class="flex items-center gap-3">
								<span class="text-2xl font-bold text-gray-500">#{game.gameNumber}</span>
								<div>
									<div class="flex items-center gap-2">
										<span class="text-white font-medium">Winner:</span>
										<div
											class="w-3 h-3 rounded-full"
											style="background-color: {game.winner.color}"
										></div>
										<span class="text-risk-gold-400 font-semibold">{game.winner.username}</span>
										{#if game.winner.faction}
											<span class="text-sm text-gray-400">({game.winner.faction.name})</span>
										{/if}
									</div>
									<div class="text-sm text-gray-400 mt-0.5">
										{formatDate(game.playedAt)} • {formatDuration(game.duration)}
									</div>
								</div>
							</div>
						</div>

						<!-- Right side - Stats -->
						<div class="text-right text-sm">
							<div class="text-gray-400">{game.players.length} players</div>
							{#if game.modifications.length > 0}
								<div class="text-purple-400 mt-1">
									{game.modifications.length} changes
								</div>
							{/if}
							{#if game.packsUnlocked.length > 0}
								<div class="text-risk-gold-400 mt-1">
									📦 {game.packsUnlocked.length}
								</div>
							{/if}
						</div>
					</div>

					<!-- Modifications preview -->
					{#if game.modifications.length > 0}
						<div class="mt-3 pt-3 border-t border-gray-700/50">
							<div class="flex flex-wrap gap-2">
								{#each game.modifications.slice(0, 3) as mod}
									<span class="text-xs bg-gray-700/50 px-2 py-1 rounded text-gray-300">
										{mod.name} → {mod.territoryName}
									</span>
								{/each}
								{#if game.modifications.length > 3}
									<span class="text-xs text-gray-500">
										+{game.modifications.length - 3} more
									</span>
								{/if}
							</div>
						</div>
					{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>
