<script lang="ts">
	import { fly, fade } from 'svelte/transition';

	interface Props {
		/** Callback when campaign is created */
		onCreate: (data: { name: string; maxGames: number; maxPlayers: number }) => void;
		/** Callback to close modal */
		onClose: () => void;
	}

	let { onCreate, onClose }: Props = $props();

	// Form state
	let name = $state('');
	let maxGames = $state(15);
	let maxPlayers = $state(5);
	let isSubmitting = $state(false);

	// Validation
	let nameError = $derived(() => {
		if (name.length < 3) return 'Name must be at least 3 characters';
		if (name.length > 50) return 'Name must be less than 50 characters';
		return null;
	});

	let isValid = $derived(name.length >= 3 && name.length <= 50);

	function handleSubmit() {
		if (!isValid || isSubmitting) return;

		isSubmitting = true;
		onCreate({ name, maxGames, maxPlayers });
	}

	// Game presets
	const gamePresets = [
		{ value: 15, label: 'Standard (15 games)', description: 'Full legacy experience' },
		{ value: 10, label: 'Short (10 games)', description: 'Quicker campaign' },
		{ value: 5, label: 'Quick (5 games)', description: 'Abbreviated experience' }
	];
</script>

<div
	class="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
	onclick={(e) => e.target === e.currentTarget && onClose()}
	in:fade={{ duration: 200 }}
>
	<div
		class="card max-w-lg w-full max-h-[90vh] overflow-y-auto"
		in:fly={{ y: 20, duration: 300 }}
	>
		<!-- Header -->
		<div class="p-6 border-b border-gray-700">
			<div class="flex justify-between items-center">
				<h2 class="heading-display text-2xl text-white">Start New Campaign</h2>
				<button
					class="text-gray-400 hover:text-white text-2xl"
					onclick={onClose}
				>
					×
				</button>
			</div>
			<p class="text-gray-400 mt-2 text-sm">
				Create a new Risk Legacy campaign to play with friends.
			</p>
		</div>

		<!-- Form -->
		<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="p-6 space-y-6">
			<!-- Campaign Name -->
			<div>
				<label for="name" class="block text-sm font-medium text-gray-300 mb-2">
					Campaign Name
				</label>
				<input
					id="name"
					type="text"
					bind:value={name}
					placeholder="Enter campaign name"
					class="input w-full"
					autocomplete="off"
				/>
				{#if nameError() && name.length > 0}
					<p class="text-risk-red-400 text-sm mt-1">{nameError()}</p>
				{/if}
			</div>

			<!-- Max Games -->
			<div>
				<label class="block text-sm font-medium text-gray-300 mb-3">
					Campaign Length
				</label>
				<div class="space-y-2">
					{#each gamePresets as preset}
						<label
							class="flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors {maxGames === preset.value ? 'border-risk-blue-500 bg-risk-blue-900/20' : 'border-gray-700 hover:border-gray-600'}"
						>
							<input
								type="radio"
								name="maxGames"
								value={preset.value}
								checked={maxGames === preset.value}
								onchange={() => maxGames = preset.value}
								class="w-4 h-4 text-risk-blue-500"
							/>
							<div>
								<div class="text-white font-medium">{preset.label}</div>
								<div class="text-sm text-gray-400">{preset.description}</div>
							</div>
						</label>
					{/each}
				</div>
			</div>

			<!-- Max Players -->
			<div>
				<label for="maxPlayers" class="block text-sm font-medium text-gray-300 mb-2">
					Maximum Players
				</label>
				<select
					id="maxPlayers"
					bind:value={maxPlayers}
					class="input w-full"
				>
					<option value={3}>3 Players</option>
					<option value={4}>4 Players</option>
					<option value={5}>5 Players (Recommended)</option>
				</select>
				<p class="text-gray-500 text-sm mt-1">
					Players can join the campaign at any time before the first game.
				</p>
			</div>

			<!-- Info Box -->
			<div class="bg-gray-700/50 rounded-lg p-4 text-sm text-gray-300">
				<h4 class="font-medium text-white mb-2">About Legacy Campaigns</h4>
				<ul class="space-y-1 list-disc list-inside">
					<li>Every game permanently affects the world</li>
					<li>Cities, scars, and stickers persist between games</li>
					<li>New factions and cards are unlocked as you play</li>
					<li>The winner of the final game claims ultimate victory</li>
				</ul>
			</div>
		</form>

		<!-- Footer -->
		<div class="p-6 border-t border-gray-700 flex justify-end gap-4">
			<button class="btn-secondary" onclick={onClose}>
				Cancel
			</button>
			<button
				class="btn-primary"
				onclick={handleSubmit}
				disabled={!isValid || isSubmitting}
			>
				{isSubmitting ? 'Creating...' : 'Create Campaign'}
			</button>
		</div>
	</div>
</div>
