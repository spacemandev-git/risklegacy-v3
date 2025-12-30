<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { lobby } from '$lib/stores/lobby.js';
	import { auth } from '$lib/stores/auth.js';
	import { ws } from '$lib/ws/index.js';
	import LobbyChat from '$lib/components/lobby/LobbyChat.svelte';
	import PlayerList from '$lib/components/lobby/PlayerList.svelte';

	// Get lobby ID from route params (used for joining if not already in lobby)
	let _lobbyId = $derived($page.params.id);
	void _lobbyId; // May be used in future for direct join

	// Computed properties
	let isHost = $derived(lobby.currentLobby?.hostId === auth.user?.id);
	let isSpectator = $derived(
		lobby.currentLobby?.spectators.some((s) => s.id === auth.user?.id) ?? false
	);
	let myPlayer = $derived(
		lobby.currentLobby?.players.find((p) => p.id === auth.user?.id)
	);
	let isReady = $derived(myPlayer?.isReady ?? false);
	let allPlayersReady = $derived(
		(lobby.currentLobby?.players.filter((p) => !p.isHost).every((p) => p.isReady) ?? false) &&
		(lobby.currentLobby?.players.length ?? 0) >= 2
	);
	let canStartGame = $derived(isHost && allPlayersReady);

	// Handle game starting
	let unsub: (() => void) | null = null;

	onMount(() => {
		// Subscribe to game starting event
		unsub = ws.on('GAME_STARTING', (msg) => {
			// Navigate to game when it starts
			setTimeout(() => {
				goto(`/game/${msg.payload.gameId}`);
			}, msg.payload.countdown * 1000);
		});
	});

	onDestroy(() => {
		unsub?.();
	});

	function handleLeave() {
		lobby.leaveLobby();
		goto('/lobbies');
	}

	function handleToggleReady() {
		lobby.setReady(!isReady);
	}

	function handleStartGame() {
		if (canStartGame) {
			lobby.startGame();
		}
	}
</script>

<svelte:head>
	<title>
		{lobby.currentLobby ? `${lobby.currentLobby.campaignName} Lobby` : 'Lobby'} - Risk Legacy
	</title>
</svelte:head>

<div class="max-w-6xl mx-auto px-4 py-8">
	{#if !lobby.currentLobby}
		<div class="card p-12 text-center">
			<div class="w-8 h-8 border-4 border-risk-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
			<p class="text-gray-400">Loading lobby...</p>
		</div>
	{:else}
		<!-- Header -->
		<div class="flex items-center justify-between mb-8">
			<div>
				<h1 class="heading-display text-3xl text-risk-gold-400">
					{lobby.currentLobby.campaignName}
				</h1>
				<p class="text-gray-400">
					Hosted by {lobby.currentLobby.players.find((p) => p.isHost)?.username ?? 'Unknown'}
				</p>
			</div>

			<div class="flex items-center gap-4">
				{#if !isSpectator}
					{#if isHost}
						<button
							class="btn-gold"
							disabled={!canStartGame}
							onclick={handleStartGame}
							title={canStartGame ? '' : 'Wait for all players to be ready'}
						>
							{allPlayersReady ? '🎮 Start Game' : 'Waiting for players...'}
						</button>
					{:else}
						<button
							class="btn-primary"
							onclick={handleToggleReady}
							class:bg-green-600={isReady}
							class:hover:bg-green-700={isReady}
						>
							{isReady ? '✓ Ready!' : 'Click when Ready'}
						</button>
					{/if}
				{/if}
				<button class="btn-secondary" onclick={handleLeave}> Leave Lobby </button>
			</div>
		</div>

		<!-- Error display -->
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

		<!-- Main content -->
		<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
			<!-- Players & Settings -->
			<div class="lg:col-span-1 space-y-6">
				<!-- Players list -->
				<div class="card p-4">
					<h2 class="heading-display text-lg text-gray-300 mb-4">Players</h2>
					<PlayerList
						players={lobby.currentLobby.players}
						spectators={lobby.currentLobby.spectators}
						hostId={lobby.currentLobby.hostId}
						currentUserId={auth.user?.id}
						isHost={isHost}
						onKick={isHost ? (playerId) => lobby.kickPlayer(playerId) : undefined}
					/>
				</div>

				<!-- Game settings -->
				<div class="card p-4">
					<h2 class="heading-display text-lg text-gray-300 mb-4">Settings</h2>
					<div class="space-y-2 text-sm">
						<div class="flex justify-between">
							<span class="text-gray-400">Max Players</span>
							<span class="text-gray-200">{lobby.currentLobby.settings.maxPlayers}</span>
						</div>
						<div class="flex justify-between">
							<span class="text-gray-400">Turn Time</span>
							<span class="text-gray-200">
								{lobby.currentLobby.settings.turnTimeLimit === 0
									? 'No Limit'
									: `${lobby.currentLobby.settings.turnTimeLimit / 60} min`}
							</span>
						</div>
						<div class="flex justify-between">
							<span class="text-gray-400">Board Version</span>
							<span class="text-gray-200 capitalize">{lobby.currentLobby.settings.boardVersion}</span>
						</div>
						<div class="flex justify-between">
							<span class="text-gray-400">Spectators</span>
							<span class="text-gray-200">
								{lobby.currentLobby.settings.allowSpectators ? 'Allowed' : 'Disabled'}
							</span>
						</div>
					</div>
				</div>

				<!-- Spectator badge -->
				{#if isSpectator}
					<div class="card p-4 border-gray-600">
						<div class="flex items-center gap-2 text-gray-400">
							<span class="text-xl">👁️</span>
							<span>You are spectating this game</span>
						</div>
					</div>
				{/if}
			</div>

			<!-- Chat -->
			<div class="lg:col-span-2">
				<div class="card h-96 lg:h-[600px] flex flex-col">
					<h2 class="heading-display text-lg text-gray-300 p-4 border-b border-gray-700">Chat</h2>
					<div class="flex-1 overflow-hidden">
						<LobbyChat
							messages={lobby.chatMessages}
							onSend={(msg) => lobby.sendChat(msg)}
							currentUserId={auth.user?.id}
						/>
					</div>
				</div>
			</div>
		</div>
	{/if}
</div>
