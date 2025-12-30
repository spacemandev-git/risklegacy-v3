<script lang="ts">
	import { fly, fade } from 'svelte/transition';

	// Track online/offline status
	let isOnline = $state(true);
	let showBanner = $state(false);

	// Initialize in browser
	if (typeof window !== 'undefined') {
		isOnline = navigator.onLine;

		window.addEventListener('online', () => {
			isOnline = true;
			showBanner = true;
			setTimeout(() => showBanner = false, 3000);
		});

		window.addEventListener('offline', () => {
			isOnline = false;
			showBanner = true;
		});
	}
</script>

{#if showBanner}
	<div
		class="fixed top-0 left-0 right-0 z-[100]"
		in:fly={{ y: -50, duration: 300 }}
		out:fade={{ duration: 200 }}
	>
		<div class="p-3 text-center text-sm font-medium {isOnline ? 'bg-green-600' : 'bg-risk-red-600'}">
			{#if isOnline}
				<span>✓ Connection restored</span>
			{:else}
				<div class="flex items-center justify-center gap-2">
					<span class="inline-block w-2 h-2 bg-white rounded-full animate-pulse"></span>
					<span>You're offline. Some features may be unavailable.</span>
				</div>
			{/if}
		</div>
	</div>
{/if}
