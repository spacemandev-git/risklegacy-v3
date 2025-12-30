<script lang="ts">
	import type { LobbySettings, CampaignId } from '@risklegacy/shared';

	interface Campaign {
		id: string;
		name: string;
	}

	interface Props {
		campaigns: Campaign[];
		onClose: () => void;
		onCreate: (campaignId: CampaignId, settings: LobbySettings) => void;
		isCreating?: boolean;
	}

	let { campaigns, onClose, onCreate, isCreating = false }: Props = $props();

	// Form state
	let selectedCampaignId = $state(campaigns[0]?.id || '');
	let maxPlayers = $state<3 | 4 | 5>(5);
	let allowSpectators = $state(true);
	let maxSpectators = $state(10);
	let turnTimeLimit = $state(0);
	let isPrivate = $state(false);
	let password = $state('');

	function handleSubmit(e: Event) {
		e.preventDefault();

		if (!selectedCampaignId) return;

		const settings: LobbySettings = {
			maxPlayers,
			allowSpectators,
			maxSpectators,
			turnTimeLimit,
			boardVersion: 'original', // Will be determined by campaign
			isPrivate,
			...(isPrivate && password ? { password } : {})
		};

		onCreate(selectedCampaignId, settings);
	}
</script>

<div
	class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
	onclick={onClose}
	onkeydown={(e) => e.key === 'Escape' && onClose()}
	role="dialog"
	aria-modal="true"
	tabindex="-1"
>
	<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
	<div class="card p-6 w-full max-w-md" onclick={(e) => e.stopPropagation()}>
		<div class="flex items-center justify-between mb-6">
			<h2 class="heading-display text-2xl text-risk-gold-400">Create Lobby</h2>
			<button class="text-gray-400 hover:text-gray-200 text-2xl" onclick={onClose}> ✕ </button>
		</div>

		<form onsubmit={handleSubmit} class="space-y-4">
			<!-- Campaign Selection -->
			<div>
				<label for="campaign" class="block text-sm font-medium text-gray-300 mb-2">Campaign</label>
				<select id="campaign" class="input-field w-full" bind:value={selectedCampaignId}>
					{#if campaigns.length === 0}
						<option value="">No campaigns available</option>
					{:else}
						{#each campaigns as campaign}
							<option value={campaign.id}>{campaign.name}</option>
						{/each}
					{/if}
				</select>
			</div>

			<!-- Max Players -->
			<div>
				<label for="maxPlayers" class="block text-sm font-medium text-gray-300 mb-2"
					>Max Players</label
				>
				<select id="maxPlayers" class="input-field w-full" bind:value={maxPlayers}>
					<option value={3}>3 Players</option>
					<option value={4}>4 Players</option>
					<option value={5}>5 Players</option>
				</select>
			</div>

			<!-- Turn Time Limit -->
			<div>
				<label for="turnTime" class="block text-sm font-medium text-gray-300 mb-2"
					>Turn Time Limit</label
				>
				<select id="turnTime" class="input-field w-full" bind:value={turnTimeLimit}>
					<option value={0}>No Limit</option>
					<option value={60}>1 minute</option>
					<option value={120}>2 minutes</option>
					<option value={300}>5 minutes</option>
					<option value={600}>10 minutes</option>
				</select>
			</div>

			<!-- Spectators -->
			<div class="flex items-center gap-4">
				<label class="flex items-center gap-2 text-gray-300">
					<input type="checkbox" class="w-4 h-4 rounded" bind:checked={allowSpectators} />
					Allow Spectators
				</label>
				{#if allowSpectators}
					<select class="input-field w-24" bind:value={maxSpectators}>
						<option value={5}>Max 5</option>
						<option value={10}>Max 10</option>
						<option value={20}>Max 20</option>
					</select>
				{/if}
			</div>

			<!-- Private Lobby -->
			<div>
				<label class="flex items-center gap-2 text-gray-300">
					<input type="checkbox" class="w-4 h-4 rounded" bind:checked={isPrivate} />
					Private Lobby (Requires Password)
				</label>
				{#if isPrivate}
					<input
						type="password"
						class="input-field w-full mt-2"
						placeholder="Lobby password"
						bind:value={password}
					/>
				{/if}
			</div>

			<!-- Actions -->
			<div class="flex gap-3 pt-4">
				<button type="button" class="btn-secondary flex-1" onclick={onClose}> Cancel </button>
				<button
					type="submit"
					class="btn-primary flex-1"
					disabled={isCreating || !selectedCampaignId}
				>
					{isCreating ? 'Creating...' : 'Create Lobby'}
				</button>
			</div>
		</form>
	</div>
</div>
