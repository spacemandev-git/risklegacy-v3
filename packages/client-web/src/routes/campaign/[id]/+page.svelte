<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { fly } from 'svelte/transition';
	import { CampaignHistory } from '$lib/components/campaign/index.js';

	// Get campaign ID from route
	let campaignId = $derived($page.params.id);

	// Mock campaign data - would come from API
	let campaign = $state({
		id: campaignId,
		name: 'The First War',
		createdAt: '2024-01-15T12:00:00Z',
		gamesPlayed: 7,
		maxGames: 15,
		players: [
			{ id: '1', username: 'Alice', color: '#ef4444', wins: 3, stars: 15, faction: { id: 'enclave', name: 'Enclave of the Bear' } },
			{ id: '2', username: 'Bob', color: '#3b82f6', wins: 2, stars: 10, faction: { id: 'khan', name: 'Khan Industries' } },
			{ id: '3', username: 'Charlie', color: '#22c55e', wins: 1, stars: 6, faction: { id: 'saharan', name: 'Saharan Republic' } },
			{ id: '4', username: 'Diana', color: '#eab308', wins: 1, stars: 5, faction: { id: 'imperial', name: 'Imperial Balkania' } }
		],
		status: 'active' as const,
		lastPlayedAt: '2024-12-28T18:30:00Z',
		unlockedPacks: [
			{ id: 'pack-1', name: 'First Blood', reason: '3 missiles used in one game' },
			{ id: 'pack-2', name: 'World Powers', reason: 'Player controlled 9 territories' }
		],
		boardModifications: [
			{ territoryId: 'brazil', type: 'minor_city', name: 'São Paulo' },
			{ territoryId: 'western_europe', type: 'coin', name: 'Gold Coin' },
			{ territoryId: 'alaska', type: 'scar', name: 'Ammo Shortage' },
			{ territoryId: 'japan', type: 'major_city', name: 'Tokyo' },
			{ territoryId: 'egypt', type: 'fortification', name: 'Bunker' }
		]
	});

	// Mock game history
	let gameHistory = $state([
		{
			id: 'game-7',
			gameNumber: 7,
			playedAt: '2024-12-28T18:30:00Z',
			duration: 90,
			winner: { id: '1', username: 'Alice', color: '#ef4444', faction: { id: 'enclave', name: 'Enclave of the Bear' } },
			players: [
				{ id: '1', username: 'Alice', color: '#ef4444', stars: 4, territoriesControlled: 18 },
				{ id: '2', username: 'Bob', color: '#3b82f6', stars: 2, territoriesControlled: 12 },
				{ id: '3', username: 'Charlie', color: '#22c55e', stars: 1, territoriesControlled: 8 },
				{ id: '4', username: 'Diana', color: '#eab308', stars: 0, territoriesControlled: 4 }
			],
			modifications: [
				{ type: 'scar', name: 'Ammo Shortage', territoryId: 'alaska', territoryName: 'Alaska' }
			],
			packsUnlocked: []
		},
		{
			id: 'game-6',
			gameNumber: 6,
			playedAt: '2024-12-21T15:00:00Z',
			duration: 75,
			winner: { id: '2', username: 'Bob', color: '#3b82f6', faction: { id: 'khan', name: 'Khan Industries' } },
			players: [
				{ id: '1', username: 'Alice', color: '#ef4444', stars: 2, territoriesControlled: 14 },
				{ id: '2', username: 'Bob', color: '#3b82f6', stars: 4, territoriesControlled: 20 },
				{ id: '3', username: 'Charlie', color: '#22c55e', stars: 1, territoriesControlled: 6 },
				{ id: '4', username: 'Diana', color: '#eab308', stars: 1, territoriesControlled: 2 }
			],
			modifications: [
				{ type: 'coin', name: 'Gold Coin', territoryId: 'western_europe', territoryName: 'Western Europe' }
			],
			packsUnlocked: ['pack-2']
		}
	]);

	// Sort players by wins
	let leaderboard = $derived([...campaign.players].sort((a, b) => b.wins - a.wins || b.stars - a.stars));

	// Modification type icons
	function getModIcon(type: string): string {
		switch (type) {
			case 'coin': return '🪙';
			case 'minor_city': return '🏘️';
			case 'major_city': return '🏛️';
			case 'scar': return '⚡';
			case 'fortification': return '🏰';
			case 'bunker': return '🛡️';
			default: return '📍';
		}
	}
</script>

<svelte:head>
	<title>{campaign.name} - Risk Legacy</title>
</svelte:head>

<div class="min-h-screen p-8">
	<div class="max-w-6xl mx-auto">
		<!-- Back button -->
		<button
			class="text-gray-400 hover:text-white mb-4 flex items-center gap-2"
			onclick={() => goto('/campaigns')}
		>
			← Back to Campaigns
		</button>

		<!-- Header -->
		<div class="flex justify-between items-start mb-8" in:fly={{ y: -20, duration: 300 }}>
			<div>
				<h1 class="heading-display text-4xl text-white">{campaign.name}</h1>
				<div class="flex items-center gap-4 mt-2 text-gray-400">
					<span>Game {campaign.gamesPlayed} of {campaign.maxGames}</span>
					<span class="text-xs px-2 py-0.5 rounded-full bg-green-900/50 text-green-400">
						{campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1)}
					</span>
				</div>
			</div>
			{#if campaign.status === 'active'}
				<button class="btn-gold">
					Start Next Game
				</button>
			{/if}
		</div>

		<!-- Main Grid -->
		<div class="grid lg:grid-cols-3 gap-8">
			<!-- Left Column - Leaderboard & History -->
			<div class="lg:col-span-2 space-y-8">
				<!-- Leaderboard -->
				<div class="card p-6" in:fly={{ x: -20, duration: 300, delay: 100 }}>
					<h3 class="heading-display text-xl text-gray-300 mb-4">Leaderboard</h3>
					<div class="space-y-3">
						{#each leaderboard as player, i}
							<div class="flex items-center gap-4 p-3 rounded-lg {i === 0 ? 'bg-risk-gold-900/20 border border-risk-gold-500/30' : 'bg-gray-800/50'}">
								<div class="text-2xl w-8 text-center">
									{#if i === 0}🥇{:else if i === 1}🥈{:else if i === 2}🥉{:else}{i + 1}{/if}
								</div>
								<div
									class="w-4 h-4 rounded-full"
									style="background-color: {player.color}"
								></div>
								<div class="flex-1">
									<div class="font-semibold text-white">{player.username}</div>
									{#if player.faction}
										<div class="text-sm text-gray-400">{player.faction.name}</div>
									{/if}
								</div>
								<div class="text-right">
									<div class="text-risk-gold-400 font-bold">{player.wins} wins</div>
									<div class="text-sm text-gray-400">⭐ {player.stars} stars</div>
								</div>
							</div>
						{/each}
					</div>
				</div>

				<!-- Game History -->
				<div class="card p-6" in:fly={{ x: -20, duration: 300, delay: 200 }}>
					<CampaignHistory games={gameHistory} />
				</div>
			</div>

			<!-- Right Column - Stats & Modifications -->
			<div class="space-y-8">
				<!-- Progress -->
				<div class="card p-6" in:fly={{ x: 20, duration: 300, delay: 100 }}>
					<h3 class="heading-display text-xl text-gray-300 mb-4">Progress</h3>
					<div class="space-y-4">
						<div>
							<div class="flex justify-between text-sm mb-1">
								<span class="text-gray-400">Games Played</span>
								<span class="text-white">{campaign.gamesPlayed}/{campaign.maxGames}</span>
							</div>
							<div class="h-3 bg-gray-700 rounded-full overflow-hidden">
								<div
									class="h-full bg-risk-blue-500 rounded-full"
									style="width: {(campaign.gamesPlayed / campaign.maxGames) * 100}%"
								></div>
							</div>
						</div>
					</div>
				</div>

				<!-- Unlocked Packs -->
				<div class="card p-6" in:fly={{ x: 20, duration: 300, delay: 200 }}>
					<h3 class="heading-display text-xl text-gray-300 mb-4">Unlocked Packs</h3>
					{#if campaign.unlockedPacks.length === 0}
						<p class="text-gray-500 text-sm">No packs unlocked yet</p>
					{:else}
						<div class="space-y-3">
							{#each campaign.unlockedPacks as pack}
								<div class="bg-purple-900/30 border border-purple-500/30 rounded-lg p-3">
									<div class="flex items-center gap-2">
										<span class="text-xl">📦</span>
										<span class="font-medium text-purple-300">{pack.name}</span>
									</div>
									<p class="text-sm text-gray-400 mt-1">{pack.reason}</p>
								</div>
							{/each}
						</div>
					{/if}
				</div>

				<!-- Board Modifications -->
				<div class="card p-6" in:fly={{ x: 20, duration: 300, delay: 300 }}>
					<h3 class="heading-display text-xl text-gray-300 mb-4">Board Changes</h3>
					{#if campaign.boardModifications.length === 0}
						<p class="text-gray-500 text-sm">No modifications yet</p>
					{:else}
						<div class="space-y-2">
							{#each campaign.boardModifications as mod}
								<div class="flex items-center gap-3 p-2 bg-gray-800/50 rounded-lg">
									<span class="text-xl">{getModIcon(mod.type)}</span>
									<div class="flex-1">
										<div class="text-sm text-white">{mod.name}</div>
										<div class="text-xs text-gray-400 capitalize">{mod.territoryId.replace('_', ' ')}</div>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
