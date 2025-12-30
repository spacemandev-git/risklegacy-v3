<script lang="ts">
	import type { ChatMessage } from '@risklegacy/shared';
	import { tick } from 'svelte';

	interface Props {
		messages: ChatMessage[];
		onSend: (message: string) => void;
		currentUserId?: string;
	}

	let { messages, onSend, currentUserId }: Props = $props();

	let inputValue = $state('');
	let chatContainer: HTMLDivElement;

	// Auto-scroll to bottom when new messages arrive
	$effect(() => {
		if (messages.length > 0) {
			tick().then(() => {
				if (chatContainer) {
					chatContainer.scrollTop = chatContainer.scrollHeight;
				}
			});
		}
	});

	function handleSubmit(e: Event) {
		e.preventDefault();
		if (inputValue.trim()) {
			onSend(inputValue);
			inputValue = '';
		}
	}

	function formatTime(date: Date): string {
		return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}
</script>

<div class="flex flex-col h-full">
	<!-- Chat messages -->
	<div class="flex-1 overflow-y-auto p-4 space-y-2" bind:this={chatContainer}>
		{#if messages.length === 0}
			<p class="text-gray-500 text-center text-sm">No messages yet</p>
		{:else}
			{#each messages as message}
				<div
					class="text-sm"
					class:text-gray-400={message.isSystem}
					class:italic={message.isSystem}
				>
					{#if message.isSystem}
						<span class="text-gray-500 text-xs mr-2">{formatTime(message.timestamp)}</span>
						{message.message}
					{:else}
						<span class="text-gray-500 text-xs mr-2">{formatTime(message.timestamp)}</span>
						<span
							class="font-semibold"
							class:text-risk-gold-400={message.playerId === currentUserId}
							class:text-risk-blue-400={message.playerId !== currentUserId}
						>
							{message.username}:
						</span>
						<span class="text-gray-200 ml-1">{message.message}</span>
					{/if}
				</div>
			{/each}
		{/if}
	</div>

	<!-- Chat input -->
	<form onsubmit={handleSubmit} class="p-4 border-t border-gray-700">
		<div class="flex gap-2">
			<input
				type="text"
				class="input-field flex-1"
				placeholder="Type a message..."
				bind:value={inputValue}
				maxlength="500"
			/>
			<button type="submit" class="btn-primary px-4" disabled={!inputValue.trim()}> Send </button>
		</div>
	</form>
</div>
