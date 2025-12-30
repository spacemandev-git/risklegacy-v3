<script lang="ts">
	import { goto } from '$app/navigation';
	import { CampaignCard, CreateCampaign } from '$lib/components/campaign/index.js';
	import { auth } from '$lib/stores/auth.js';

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

	// Mock campaign data - would come from API
	let campaigns = $state<Campaign[]>([
		{
			id: 'campaign-1',
			name: 'The First War',
			createdAt: '2024-01-15T12:00:00Z',
			gamesPlayed: 7,
			maxGames: 15,
			players: [
				{ id: '1', username: 'Alice', color: '#ef4444', wins: 3, faction: { id: 'enclave', name: 'Enclave of the Bear' } },
				{ id: '2', username: 'Bob', color: '#3b82f6', wins: 2, faction: { id: 'khan', name: 'Khan Industries' } },
				{ id: '3', username: 'Charlie', color: '#22c55e', wins: 1, faction: { id: 'saharan', name: 'Saharan Republic' } },
				{ id: '4', username: 'Diana', color: '#eab308', wins: 1, faction: { id: 'imperial', name: 'Imperial Balkania' } }
			],
			status: 'active' as const,
			lastPlayedAt: '2024-12-28T18:30:00Z',
			unlockedPacks: ['pack-1', 'pack-2']
		},
		{
			id: 'campaign-2',
			name: 'Legacy of Empires',
			createdAt: '2023-11-01T12:00:00Z',
			gamesPlayed: 15,
			maxGames: 15,
			players: [
				{ id: '5', username: 'Eve', color: '#a855f7', wins: 5, faction: { id: 'enclave', name: 'Enclave of the Bear' } },
				{ id: '6', username: 'Frank', color: '#f97316', wins: 4, faction: { id: 'boardwalk', name: 'Boardwalk Empire' } },
				{ id: '7', username: 'Grace', color: '#ec4899', wins: 6, faction: { id: 'die', name: 'Die Mechaniker' } }
			],
			status: 'completed' as const,
			lastPlayedAt: '2024-06-15T20:00:00Z',
			unlockedPacks: ['pack-1', 'pack-2', 'pack-3', 'pack-4', 'pack-5']
		}
	]);

	let showCreateModal = $state(false);
	let searchQuery = $state('');
	let statusFilter = $state<'all' | 'active' | 'completed' | 'abandoned'>('all');

	// Filter campaigns
	let filteredCampaigns = $derived(() => {
		return campaigns.filter(c => {
			const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
				c.players.some(p => p.username.toLowerCase().includes(searchQuery.toLowerCase()));
			const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
			return matchesSearch && matchesStatus;
		});
	});

	function handleCreateCampaign(data: { name: string; maxGames: number; maxPlayers: number }) {
		// Would call API to create campaign
		console.log('Creating campaign:', data);
		const newCampaign = {
			id: `campaign-${Date.now()}`,
			name: data.name,
			createdAt: new Date().toISOString(),
			gamesPlayed: 0,
			maxGames: data.maxGames,
			players: [
				{
					id: auth.user?.id || 'self',
					username: auth.user?.username || 'You',
					color: '#3b82f6',
					wins: 0
				}
			],
			status: 'active' as const,
			lastPlayedAt: null,
			unlockedPacks: []
		};
		campaigns = [newCampaign, ...campaigns];
		showCreateModal = false;
		goto(`/campaign/${newCampaign.id}`);
	}
</script>

<svelte:head>
	<title>Campaigns - Risk Legacy</title>
</svelte:head>

<div class="min-h-screen p-8">
	<div class="max-w-6xl mx-auto">
		<!-- Header -->
		<div class="flex justify-between items-center mb-8">
			<div>
				<h1 class="heading-display text-4xl text-white">Your Campaigns</h1>
				<p class="text-gray-400 mt-2">
					Continue your legacy or start a new conquest
				</p>
			</div>
			<button class="btn-primary" onclick={() => showCreateModal = true}>
				+ New Campaign
			</button>
		</div>

		<!-- Filters -->
		<div class="flex gap-4 mb-6">
			<input
				type="text"
				placeholder="Search campaigns or players..."
				bind:value={searchQuery}
				class="input flex-1"
			/>
			<select bind:value={statusFilter} class="input w-48">
				<option value="all">All Campaigns</option>
				<option value="active">Active</option>
				<option value="completed">Completed</option>
				<option value="abandoned">Abandoned</option>
			</select>
		</div>

		<!-- Campaign Grid -->
		{#if filteredCampaigns().length === 0}
			<div class="text-center py-16">
				<div class="text-6xl mb-4">🗺️</div>
				<h2 class="heading-display text-2xl text-gray-300 mb-2">No Campaigns Found</h2>
				<p class="text-gray-400 mb-6">
					{#if searchQuery || statusFilter !== 'all'}
						No campaigns match your search criteria.
					{:else}
						Start your first campaign and begin your legacy!
					{/if}
				</p>
				{#if !searchQuery && statusFilter === 'all'}
					<button class="btn-primary" onclick={() => showCreateModal = true}>
						Create Your First Campaign
					</button>
				{/if}
			</div>
		{:else}
			<div class="grid md:grid-cols-2 gap-6">
				{#each filteredCampaigns() as campaign, i}
					<CampaignCard
						{campaign}
						index={i}
						onClick={() => goto(`/campaign/${campaign.id}`)}
					/>
				{/each}
			</div>
		{/if}
	</div>
</div>

<!-- Create Campaign Modal -->
{#if showCreateModal}
	<CreateCampaign
		onCreate={handleCreateCampaign}
		onClose={() => showCreateModal = false}
	/>
{/if}
