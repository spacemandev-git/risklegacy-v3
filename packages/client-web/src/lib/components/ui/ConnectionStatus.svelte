<script lang="ts">
	import { ws } from '$lib/ws/index.js';

	interface Props {
		showLabel?: boolean;
		size?: 'sm' | 'md' | 'lg';
	}

	let { showLabel = true, size = 'md' }: Props = $props();

	// Derive display values from ws store
	let statusText = $derived(() => {
		switch (ws.status) {
			case 'connected':
				return 'Connected';
			case 'connecting':
				return 'Connecting...';
			case 'reconnecting':
				return `Reconnecting (${ws.state.reconnectAttempts})...`;
			case 'disconnected':
				return 'Offline';
			case 'error':
				return 'Error';
			default:
				return 'Unknown';
		}
	});

	let statusColor = $derived(() => {
		switch (ws.status) {
			case 'connected':
				return 'bg-green-500';
			case 'connecting':
			case 'reconnecting':
				return 'bg-yellow-500';
			case 'disconnected':
				return 'bg-gray-500';
			case 'error':
				return 'bg-red-500';
			default:
				return 'bg-gray-500';
		}
	});

	let dotSize = $derived(() => {
		switch (size) {
			case 'sm':
				return 'w-2 h-2';
			case 'lg':
				return 'w-4 h-4';
			default:
				return 'w-3 h-3';
		}
	});

	let textSize = $derived(() => {
		switch (size) {
			case 'sm':
				return 'text-xs';
			case 'lg':
				return 'text-base';
			default:
				return 'text-sm';
		}
	});

	let shouldPulse = $derived(
		ws.status === 'connected' || ws.status === 'connecting' || ws.status === 'reconnecting'
	);
</script>

<div class="flex items-center gap-2">
	<span
		class="rounded-full {dotSize()} {statusColor()}"
		class:animate-pulse={shouldPulse}
		title={statusText()}
	></span>
	{#if showLabel}
		<span class="text-gray-400 {textSize()}">{statusText()}</span>
	{/if}
</div>
