<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import { onMount, onDestroy } from 'svelte';
	import { ws } from '$lib/ws/index.js';
	import { auth } from '$lib/stores/auth.js';
	import ConnectionStatus from '$lib/components/ui/ConnectionStatus.svelte';
	import { PUBLIC_WS_URL } from '$env/static/public';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	onMount(() => {
		// Configure WebSocket URL from environment
		ws.configure({ url: PUBLIC_WS_URL || 'ws://localhost:3000/ws', debug: true });

		// Initialize auth from stored token
		auth.initialize();
	});

	onDestroy(() => {
		ws.disconnect();
	});
</script>

<div class="min-h-screen flex flex-col safe-area-inset">
	<!-- Top navigation bar -->
	<header class="bg-gray-800 border-b border-gray-700 px-4 py-3">
		<nav class="max-w-7xl mx-auto flex items-center justify-between">
			<a href="/" class="flex items-center gap-3">
				<span class="heading-display text-xl text-risk-gold-500">Risk Legacy</span>
			</a>

			<div class="flex items-center gap-4">
				<!-- Connection status indicator -->
				<div class="hidden sm:block">
					<ConnectionStatus size="sm" />
				</div>
				<div class="sm:hidden">
					<ConnectionStatus showLabel={false} size="sm" />
				</div>

				<!-- Navigation links based on auth state -->
				<div class="flex items-center gap-2">
					<a href="/lobbies" class="btn-secondary text-sm">Lobbies</a>
					<a href="/campaigns" class="btn-secondary text-sm">Campaigns</a>
					{#if auth.isAuthenticated}
						<div class="relative group">
							<button class="btn-secondary text-sm flex items-center gap-2">
								<span class="hidden sm:inline">{auth.user?.username || 'User'}</span>
								<span class="sm:hidden">👤</span>
								<span class="text-xs">▼</span>
							</button>
							<div class="absolute right-0 mt-2 w-48 bg-gray-800 rounded-lg shadow-lg border border-gray-700 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
								<a href="/profile" class="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 rounded-t-lg">
									Profile
								</a>
								<button
									class="w-full text-left px-4 py-2 text-sm text-risk-red-400 hover:bg-gray-700 rounded-b-lg"
									onclick={() => auth.logout()}
								>
									Logout
								</button>
							</div>
						</div>
					{:else}
						<a href="/login" class="btn-primary text-sm">Login</a>
					{/if}
				</div>
			</div>
		</nav>
	</header>

	<!-- Main content area -->
	<main class="flex-1">
		{@render children()}
	</main>

	<!-- Footer (minimal) -->
	<footer class="bg-gray-800 border-t border-gray-700 px-4 py-3 text-center text-sm text-gray-500">
		Risk Legacy v3 &copy; {new Date().getFullYear()}
	</footer>
</div>
