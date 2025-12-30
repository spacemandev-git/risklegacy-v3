<script lang="ts">
	import { fly, fade } from 'svelte/transition';

	type ModificationType = 'coin' | 'minor_city' | 'major_city' | 'scar' | 'fortification' | 'bunker';

	interface Territory {
		id: string;
		name: string;
		continent: string;
		hasCity: boolean;
		cityType?: 'minor' | 'major';
		scars: string[];
		coins: number;
	}

	interface Props {
		/** Type of modification to apply */
		modificationType: ModificationType;
		/** Name of the modification (e.g., "Ammo Shortage") */
		modificationName: string;
		/** Player making the modification */
		playerName: string;
		/** Player's color */
		playerColor: string;
		/** Available territories to modify */
		territories: Territory[];
		/** Callback when territory is selected */
		onSelectTerritory: (territoryId: string) => void;
		/** Callback to cancel */
		onCancel: () => void;
	}

	let {
		modificationType,
		modificationName,
		playerName,
		playerColor,
		territories,
		onSelectTerritory,
		onCancel
	}: Props = $props();

	// Filter territories based on modification type
	let validTerritories = $derived(territories.filter(t => {
		switch (modificationType) {
			case 'coin':
				return true; // Coins can go anywhere
			case 'minor_city':
			case 'major_city':
				return !t.hasCity; // Can only add city to empty territory
			case 'scar':
				return t.scars.length < 3; // Max 3 scars per territory
			case 'fortification':
			case 'bunker':
				return true; // Defense mods can go anywhere
			default:
				return true;
		}
	}));

	// Group by continent
	let territoriesByContinent = $derived(() => {
		const grouped: Record<string, Territory[]> = {};
		for (const t of validTerritories) {
			if (!grouped[t.continent]) {
				grouped[t.continent] = [];
			}
			grouped[t.continent].push(t);
		}
		return grouped;
	});

	let selectedTerritoryId = $state<string | null>(null);
	let confirming = $state(false);

	function getModificationDescription(): string {
		switch (modificationType) {
			case 'coin':
				return 'Place a coin on a territory. The controlling player gets +1 coin value at game start.';
			case 'minor_city':
				return 'Found a minor city. Provides +1 troop bonus to controlling player.';
			case 'major_city':
				return 'Found a major city. Provides +1 troop bonus and can be used as HQ.';
			case 'scar':
				return `Apply the "${modificationName}" scar. This permanently affects the territory.`;
			case 'fortification':
				return 'Add a fortification. Provides +1 defense in battles.';
			case 'bunker':
				return 'Build a bunker. Defenders can use one extra die.';
			default:
				return 'Select a territory to modify.';
		}
	}

	function getModificationIcon(): string {
		switch (modificationType) {
			case 'coin': return '🪙';
			case 'minor_city': return '🏘️';
			case 'major_city': return '🏛️';
			case 'scar': return '⚡';
			case 'fortification': return '🏰';
			case 'bunker': return '🛡️';
			default: return '🎯';
		}
	}

	function handleConfirm() {
		if (selectedTerritoryId) {
			confirming = true;
			onSelectTerritory(selectedTerritoryId);
		}
	}
</script>

<div class="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" in:fade={{ duration: 200 }}>
	<div class="card max-w-2xl w-full max-h-[90vh] overflow-y-auto" in:fly={{ y: 20, duration: 300 }}>
		<!-- Header -->
		<div class="p-6 border-b border-gray-700">
			<div class="flex justify-between items-start">
				<div>
					<div class="flex items-center gap-3">
						<span class="text-3xl">{getModificationIcon()}</span>
						<h2 class="heading-display text-2xl text-white">
							{modificationName}
						</h2>
					</div>
					<p class="text-gray-400 mt-2 flex items-center gap-2">
						<span
							class="w-3 h-3 rounded-full"
							style="background-color: {playerColor}"
						></span>
						{playerName}'s turn to modify the board
					</p>
				</div>
				<button
					class="text-gray-400 hover:text-white text-2xl"
					onclick={onCancel}
				>
					×
				</button>
			</div>

			<div class="mt-4 bg-gray-700/50 rounded-lg p-4">
				<p class="text-gray-300 text-sm">
					{getModificationDescription()}
				</p>
			</div>
		</div>

		<!-- Territory Selection -->
		<div class="p-6">
			{#if validTerritories.length === 0}
				<div class="text-center py-8">
					<p class="text-gray-400">No valid territories for this modification.</p>
				</div>
			{:else}
				<p class="text-gray-400 text-sm mb-4">
					Select a territory ({validTerritories.length} available)
				</p>

				<div class="space-y-6">
					{#each Object.entries(territoriesByContinent()) as [continent, continentTerritories]}
						<div>
							<h3 class="text-sm font-medium text-gray-500 uppercase tracking-wider mb-2">
								{continent}
							</h3>
							<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
								{#each continentTerritories as territory}
									{@const isSelected = selectedTerritoryId === territory.id}
									<button
										class="text-left p-3 rounded-lg border transition-all {isSelected ? 'border-risk-gold-500 bg-risk-gold-900/30' : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'}"
										onclick={() => selectedTerritoryId = territory.id}
									>
										<div class="font-medium text-white text-sm truncate">
											{territory.name}
										</div>
										<div class="flex items-center gap-1 mt-1 text-xs">
											{#if territory.coins > 0}
												<span>🪙×{territory.coins}</span>
											{/if}
											{#if territory.hasCity}
												<span>{territory.cityType === 'major' ? '🏛️' : '🏘️'}</span>
											{/if}
											{#if territory.scars.length > 0}
												<span>⚡×{territory.scars.length}</span>
											{/if}
											{#if territory.coins === 0 && !territory.hasCity && territory.scars.length === 0}
												<span class="text-gray-500">No modifiers</span>
											{/if}
										</div>
									</button>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Footer -->
		<div class="p-6 border-t border-gray-700 flex justify-between">
			<button class="btn-secondary" onclick={onCancel}>
				Cancel
			</button>
			{#if selectedTerritoryId}
				<button
					class="btn-gold"
					onclick={handleConfirm}
					disabled={confirming}
				>
					{confirming ? 'Applying...' : 'Apply Modification'}
				</button>
			{/if}
		</div>
	</div>
</div>
