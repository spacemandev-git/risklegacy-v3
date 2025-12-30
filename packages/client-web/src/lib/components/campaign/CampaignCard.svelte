<script lang="ts">
	import { fly } from 'svelte/transition';

	interface Campaign {
		id: string;
		name: string;
		createdAt: string;
		gamesPlayed: number;
		maxGames: number;
		players: {
			id: string;
			username: string;
			color: string;
			wins: number;
			faction?: { id: string; name: string };
		}[];
		status: 'active' | 'completed' | 'abandoned';
		lastPlayedAt: string | null;
		unlockedPacks: string[];
	}

	interface Props {
		/** Campaign data */
		campaign: Campaign;
		/** Animation delay index */
		index?: number;
		/** Callback when card is clicked */
		onClick?: () => void;
	}

	let {
		campaign,
		index = 0,
		onClick = () => {}
	}: Props = $props();

	// Format date
	function formatDate(dateStr: string | null): string {
		if (!dateStr) return 'Never';
		const date = new Date(dateStr);
		return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}

	// Get status badge styling
	function getStatusStyles(status: Campaign['status']): { bg: string; text: string; label: string } {
		switch (status) {
			case 'active':
				return { bg: 'bg-green-900/50', text: 'text-green-400', label: 'Active' };
			case 'completed':
				return { bg: 'bg-risk-gold-900/50', text: 'text-risk-gold-400', label: 'Completed' };
			case 'abandoned':
				return { bg: 'bg-gray-700', text: 'text-gray-400', label: 'Abandoned' };
		}
	}

	let statusStyles = $derived(getStatusStyles(campaign.status));

	// Sort players by wins
	let sortedPlayers = $derived([...campaign.players].sort((a, b) => b.wins - a.wins));
</script>

<button
	class="card p-6 text-left w-full hover:ring-2 hover:ring-risk-blue-500/50 transition-all group"
	onclick={onClick}
	in:fly={{ y: 20, duration: 300, delay: index * 50 }}
>
	<div class="flex justify-between items-start mb-4">
		<!-- Title and status -->
		<div>
			<h3 class="heading-display text-xl text-white group-hover:text-risk-blue-400 transition-colors">
				{campaign.name}
			</h3>
			<p class="text-sm text-gray-400 mt-1">
				Created {formatDate(campaign.createdAt)}
			</p>
		</div>
		<span class={`px-3 py-1 rounded-full text-xs font-medium ${statusStyles.bg} ${statusStyles.text}`}>
			{statusStyles.label}
		</span>
	</div>

	<!-- Progress -->
	<div class="mb-4">
		<div class="flex justify-between text-sm mb-2">
			<span class="text-gray-400">Games Played</span>
			<span class="text-white font-medium">{campaign.gamesPlayed} / {campaign.maxGames}</span>
		</div>
		<div class="h-2 bg-gray-700 rounded-full overflow-hidden">
			<div
				class="h-full bg-risk-blue-500 rounded-full transition-all"
				style="width: {(campaign.gamesPlayed / campaign.maxGames) * 100}%"
			></div>
		</div>
	</div>

	<!-- Players -->
	<div class="mb-4">
		<div class="text-sm text-gray-400 mb-2">Players ({campaign.players.length})</div>
		<div class="flex flex-wrap gap-2">
			{#each sortedPlayers as player}
				<div class="flex items-center gap-2 bg-gray-700/50 rounded-full px-3 py-1">
					<div
						class="w-2.5 h-2.5 rounded-full"
						style="background-color: {player.color}"
					></div>
					<span class="text-sm text-white">{player.username}</span>
					{#if player.wins > 0}
						<span class="text-xs text-risk-gold-400">🏆{player.wins}</span>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- Footer -->
	<div class="flex justify-between items-center pt-4 border-t border-gray-700">
		<div class="text-sm text-gray-400">
			Last played: {formatDate(campaign.lastPlayedAt)}
		</div>
		{#if campaign.unlockedPacks.length > 0}
			<div class="flex items-center gap-1 text-sm text-purple-400">
				<span>📦</span>
				<span>{campaign.unlockedPacks.length} packs unlocked</span>
			</div>
		{/if}
	</div>
</button>
