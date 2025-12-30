<script lang="ts">
	import { fly, scale } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';

	interface LegacyReward {
		id: string;
		type: 'coin' | 'major_city' | 'minor_city' | 'scar' | 'power' | 'rename';
		name: string;
		description: string;
		icon: string;
	}

	interface Props {
		/** Whether this player is the winner */
		isWinner: boolean;
		/** Player's username */
		playerName: string;
		/** Player's faction */
		playerFaction?: { id: string; name: string };
		/** Available rewards to choose from */
		availableRewards: LegacyReward[];
		/** Whether the player has already selected a reward */
		hasSelected: boolean;
		/** Callback when a reward is selected */
		onSelect: (rewardId: string) => void;
		/** Callback to close the selector */
		onClose: () => void;
	}

	let {
		isWinner,
		playerName,
		playerFaction = undefined,
		availableRewards,
		hasSelected,
		onSelect,
		onClose
	}: Props = $props();

	// Selected reward (before confirmation)
	let selectedRewardId = $state<string | null>(null);
	let confirming = $state(false);

	function handleSelect(rewardId: string) {
		if (hasSelected) return;
		selectedRewardId = rewardId;
	}

	function confirmSelection() {
		if (selectedRewardId) {
			confirming = true;
			onSelect(selectedRewardId);
		}
	}

	function getRewardTypeColor(type: LegacyReward['type']): string {
		switch (type) {
			case 'coin': return 'text-risk-gold-400';
			case 'major_city': return 'text-risk-blue-400';
			case 'minor_city': return 'text-risk-blue-300';
			case 'scar': return 'text-risk-red-400';
			case 'power': return 'text-purple-400';
			case 'rename': return 'text-green-400';
			default: return 'text-gray-400';
		}
	}
</script>

<div class="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
	<div
		class="card max-w-2xl w-full max-h-[90vh] overflow-y-auto"
		in:scale={{ duration: 300, easing: quintOut }}
	>
		<!-- Header -->
		<div class="p-6 border-b border-gray-700">
			<div class="flex justify-between items-start">
				<div>
					<h2 class="heading-display text-2xl text-white">
						{isWinner ? 'Winner\'s Reward' : 'Choose Your Legacy'}
					</h2>
					<p class="text-gray-400 mt-1">
						{playerName}
						{#if playerFaction}
							<span class="text-sm">• {playerFaction.name}</span>
						{/if}
					</p>
				</div>
				<button
					class="text-gray-400 hover:text-white text-2xl"
					onclick={onClose}
				>
					×
				</button>
			</div>

			{#if isWinner}
				<div class="mt-4 bg-risk-gold-900/30 border border-risk-gold-500/50 rounded-lg p-4">
					<p class="text-risk-gold-300 text-sm">
						🏆 As the winner, you may choose first AND get an additional reward!
					</p>
				</div>
			{/if}
		</div>

		<!-- Rewards Grid -->
		<div class="p-6">
			{#if hasSelected}
				<div class="text-center py-8">
					<div class="text-4xl mb-4">✅</div>
					<p class="text-xl text-green-400">Reward Selected!</p>
					<p class="text-gray-400 mt-2">
						Waiting for other players to make their selections...
					</p>
				</div>
			{:else}
				<p class="text-gray-400 mb-6">
					Select your legacy reward. This will permanently affect future games!
				</p>

				<div class="grid gap-4">
					{#each availableRewards as reward, i (reward.id)}
						{@const isSelected = selectedRewardId === reward.id}
						<button
							class="text-left p-4 rounded-xl border-2 transition-all duration-200 {isSelected ? 'border-risk-gold-500 bg-risk-gold-900/30' : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'}"
							onclick={() => handleSelect(reward.id)}
							in:fly={{ y: 20, duration: 300, delay: i * 50 }}
						>
							<div class="flex items-start gap-4">
								<div class="text-3xl">{reward.icon}</div>
								<div class="flex-1">
									<div class="flex items-center gap-2">
										<h3 class="font-semibold text-white">{reward.name}</h3>
										<span class={`text-xs uppercase font-medium ${getRewardTypeColor(reward.type)}`}>
											{reward.type.replace('_', ' ')}
										</span>
									</div>
									<p class="text-gray-400 text-sm mt-1">{reward.description}</p>
								</div>
								{#if selectedRewardId === reward.id}
									<div class="text-risk-gold-400 text-xl">✓</div>
								{/if}
							</div>
						</button>
					{/each}
				</div>

				<!-- Confirm Button -->
				{#if selectedRewardId}
					<div class="mt-6 flex justify-end" in:fly={{ y: 20, duration: 200 }}>
						<button
							class="btn-gold px-8 py-3"
							onclick={confirmSelection}
							disabled={confirming}
						>
							{confirming ? 'Confirming...' : 'Confirm Selection'}
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
