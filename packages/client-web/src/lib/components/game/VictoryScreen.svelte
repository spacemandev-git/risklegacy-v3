<script lang="ts">
	import { fly, scale, fade } from 'svelte/transition';
	import { quintOut, elasticOut } from 'svelte/easing';

	interface PlayerStats {
		playerId: string;
		username: string;
		faction?: { id: string; name: string };
		color: string;
		territoriesControlled: number;
		troopsDeployed: number;
		stars: number;
		isWinner: boolean;
	}

	interface Props {
		/** The winner's info */
		winner: PlayerStats;
		/** All player stats */
		allPlayers: PlayerStats[];
		/** Game duration in minutes */
		gameDuration: number;
		/** Number of turns played */
		totalTurns: number;
		/** Campaign name if applicable */
		campaignName?: string;
		/** Callback when user wants to see legacy rewards */
		onViewRewards: () => void;
		/** Callback when user wants to return to lobby */
		onReturnToLobby: () => void;
	}

	let {
		winner,
		allPlayers,
		gameDuration,
		totalTurns,
		campaignName = undefined,
		onViewRewards,
		onReturnToLobby
	}: Props = $props();

	// Sort players by stars (winner first)
	let sortedPlayers = $derived([...allPlayers].sort((a, b) => {
		if (a.isWinner) return -1;
		if (b.isWinner) return 1;
		return b.stars - a.stars;
	}));

	// Animation states
	let showTrophy = $state(false);
	let showStats = $state(false);
	let showButtons = $state(false);

	// Stagger animations
	$effect(() => {
		setTimeout(() => showTrophy = true, 500);
		setTimeout(() => showStats = true, 1500);
		setTimeout(() => showButtons = true, 2500);
	});

	function formatDuration(minutes: number): string {
		const hours = Math.floor(minutes / 60);
		const mins = minutes % 60;
		if (hours > 0) {
			return `${hours}h ${mins}m`;
		}
		return `${mins}m`;
	}

	function getRankBadge(index: number): string {
		switch (index) {
			case 0: return '🥇';
			case 1: return '🥈';
			case 2: return '🥉';
			default: return `${index + 1}th`;
		}
	}
</script>

<div class="fixed inset-0 bg-black/90 flex items-center justify-center z-50 overflow-auto py-8">
	<div class="max-w-2xl w-full mx-4" in:fade={{ duration: 300 }}>
		<!-- Trophy and Winner Announcement -->
		{#if showTrophy}
			<div class="text-center mb-8" in:scale={{ duration: 800, easing: elasticOut }}>
				<div class="text-8xl mb-4">🏆</div>
				<h1 class="heading-display text-5xl text-risk-gold-400 mb-2">Victory!</h1>
				<p class="text-2xl text-white">
					<span class="font-bold" style="color: {winner.color}">{winner.username}</span>
					has conquered the world!
				</p>
				{#if winner.faction}
					<p class="text-lg text-gray-400 mt-2">
						Playing as the {winner.faction.name}
					</p>
				{/if}
				{#if campaignName}
					<p class="text-sm text-risk-blue-400 mt-1">
						{campaignName} Campaign
					</p>
				{/if}
			</div>
		{/if}

		<!-- Game Stats -->
		{#if showStats}
			<div class="space-y-6" in:fly={{ y: 50, duration: 500, easing: quintOut }}>
				<!-- Summary Stats -->
				<div class="bg-gray-800/80 backdrop-blur rounded-xl p-6">
					<h2 class="heading-display text-xl text-gray-300 mb-4">Game Summary</h2>
					<div class="grid grid-cols-2 gap-4 text-center">
						<div class="bg-gray-700/50 rounded-lg p-4">
							<div class="text-3xl font-bold text-white">{totalTurns}</div>
							<div class="text-sm text-gray-400">Total Turns</div>
						</div>
						<div class="bg-gray-700/50 rounded-lg p-4">
							<div class="text-3xl font-bold text-white">{formatDuration(gameDuration)}</div>
							<div class="text-sm text-gray-400">Duration</div>
						</div>
					</div>
				</div>

				<!-- Leaderboard -->
				<div class="bg-gray-800/80 backdrop-blur rounded-xl p-6">
					<h2 class="heading-display text-xl text-gray-300 mb-4">Final Standings</h2>
					<div class="space-y-2">
						{#each sortedPlayers as player, i}
							<div
								class="flex items-center gap-4 p-3 rounded-lg transition-colors {player.isWinner ? 'bg-risk-gold-900/30' : 'bg-gray-700/30'}"
								in:fly={{ x: -20, duration: 300, delay: i * 100 }}
							>
								<!-- Rank -->
								<div class="text-2xl w-10 text-center">
									{getRankBadge(i)}
								</div>

								<!-- Player Info -->
								<div class="flex-1">
									<div class="flex items-center gap-2">
										<div
											class="w-4 h-4 rounded-full"
											style="background-color: {player.color}"
										></div>
										<span class="font-semibold text-white">{player.username}</span>
										{#if player.faction}
											<span class="text-sm text-gray-400">({player.faction.name})</span>
										{/if}
									</div>
									<div class="text-sm text-gray-400 mt-1">
										{player.territoriesControlled} territories • {player.troopsDeployed} troops
									</div>
								</div>

								<!-- Stars -->
								<div class="flex items-center gap-1">
									<span class="text-risk-gold-400">⭐</span>
									<span class="text-xl font-bold text-white">{player.stars}</span>
								</div>
							</div>
						{/each}
					</div>
				</div>
			</div>
		{/if}

		<!-- Action Buttons -->
		{#if showButtons}
			<div class="mt-8 flex gap-4 justify-center" in:fly={{ y: 30, duration: 400 }}>
				{#if campaignName}
					<button class="btn-gold text-lg px-8 py-3" onclick={onViewRewards}>
						View Legacy Rewards
					</button>
				{/if}
				<button class="btn-secondary text-lg px-8 py-3" onclick={onReturnToLobby}>
					Return to Lobby
				</button>
			</div>
		{/if}
	</div>
</div>
