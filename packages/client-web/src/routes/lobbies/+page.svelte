<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { lobby } from '$lib/stores/lobby.js';
	import { auth } from '$lib/stores/auth.js';
	import { ws } from '$lib/ws/index.js';
	import LobbyCard from '$lib/components/lobby/LobbyCard.svelte';
	import CreateLobbyModal from '$lib/components/lobby/CreateLobbyModal.svelte';
	import type { LobbySettings, CampaignId } from '@risklegacy/shared';

	let isCreatingLobby = $state(false);
	let searchQuery = $state('');
	let hideFullLobbies = $state(false);

	// Mock campaigns for now - will be fetched from server
	let campaigns = $state([
		{ id: 'campaign-1', name: 'World War 3' },
		{ id: 'campaign-2', name: 'New Campaign' }
	]);

	// Fetch lobbies on mount
	onMount(() => {
		if (ws.isConnected) {
			lobby.fetchLobbies();
		} else {
			// Wait for connection
			const unsub = ws.onEvent((event) => {
				if (event.type === 'connected') {
					lobby.fetchLobbies();
					unsub();
				}
			});
		}
	});

	// Filter lobbies
	let filteredLobbies = $derived(() => {
		let result = lobby.lobbies;

		if (searchQuery) {
			const query = searchQuery.toLowerCase();
			result = result.filter(
				(l) =>
					l.hostUsername.toLowerCase().includes(query) ||
					l.campaignName.toLowerCase().includes(query)
			);
		}

		if (hideFullLobbies) {
			result = result.filter((l) => l.playerCount < l.maxPlayers);
		}

		return result;
	});

	function handleJoinLobby(lobbyId: string) {
		lobby.joinLobby(lobbyId);
		// Navigate to lobby room on successful join
		const unsub = ws.on('LOBBY_UPDATED', () => {
			unsub();
			goto(`/lobby/${lobbyId}`);
		});
	}

	function handleSpectate(lobbyId: string) {
		lobby.joinAsSpectator(lobbyId);
		const unsub = ws.on('LOBBY_UPDATED', () => {
			unsub();
			goto(`/lobby/${lobbyId}`);
		});
	}

	function handleCreateLobby(campaignId: CampaignId, settings: LobbySettings) {
		lobby.createLobby({ campaignId, settings });
		// Navigate to new lobby on creation
		const unsub = ws.on('LOBBY_CREATED', (msg) => {
			unsub();
			isCreatingLobby = false;
			goto(`/lobby/${msg.payload.lobby.id}`);
		});
	}
</script>

<svelte:head>
	<title>Game Lobbies - Risk Legacy</title>
</svelte:head>

<div class="max-w-6xl mx-auto px-4 py-8">
	<div class="flex items-center justify-between mb-8">
		<div class="flex items-center gap-4">
			<h1 class="heading-display text-3xl text-risk-gold-400">Game Lobbies</h1>
			<button
				class="btn-secondary text-sm"
				onclick={() => lobby.fetchLobbies()}
				disabled={lobby.isLoadingLobbies}
			>
				{lobby.isLoadingLobbies ? '⟳' : '↻'} Refresh
			</button>
		</div>
		<button
			class="btn-primary"
			onclick={() => (isCreatingLobby = true)}
			disabled={!auth.isAuthenticated}
			title={auth.isAuthenticated ? '' : 'Login required'}
		>
			+ Create Lobby
		</button>
	</div>

	{#if lobby.error}
		<div class="bg-risk-red-900/50 border border-risk-red-600 text-risk-red-200 px-4 py-3 rounded-lg mb-6">
			{lobby.error}
			<button
				class="float-right text-risk-red-300 hover:text-risk-red-100"
				onclick={() => lobby.clearError()}
			>
				✕
			</button>
		</div>
	{/if}

	<!-- Filters -->
	<div class="card p-4 mb-6">
		<div class="flex flex-wrap gap-4 items-center">
			<input
				type="text"
				placeholder="Search lobbies..."
				class="input-field flex-1 min-w-48"
				bind:value={searchQuery}
			/>
			<label class="flex items-center gap-2 text-gray-300">
				<input type="checkbox" class="w-4 h-4 rounded" bind:checked={hideFullLobbies} />
				Hide full lobbies
			</label>
		</div>
	</div>

	<!-- Lobby list -->
	<div class="space-y-4">
		{#if lobby.isLoadingLobbies}
			<div class="card p-12 text-center">
				<div class="w-8 h-8 border-4 border-risk-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
				<p class="text-gray-400">Loading lobbies...</p>
			</div>
		{:else if filteredLobbies().length === 0}
			<div class="card p-12 text-center">
				<p class="text-gray-400 text-lg">No lobbies available</p>
				<p class="text-gray-500 mt-2">Create one to start playing!</p>
			</div>
		{:else}
			{#each filteredLobbies() as lobbyItem}
				<LobbyCard
					lobby={lobbyItem}
					onJoin={() => handleJoinLobby(lobbyItem.id)}
					onSpectate={() => handleSpectate(lobbyItem.id)}
					isJoining={lobby.isJoiningLobby}
				/>
			{/each}
		{/if}
	</div>

	<!-- Create Lobby Modal -->
	{#if isCreatingLobby}
		<CreateLobbyModal
			{campaigns}
			onClose={() => (isCreatingLobby = false)}
			onCreate={handleCreateLobby}
			isCreating={lobby.isCreatingLobby}
		/>
	{/if}
</div>
