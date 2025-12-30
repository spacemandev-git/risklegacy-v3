<script lang="ts">
	interface Props {
		fromTerritory: string;
		toTerritory: string;
		availableTroops: number; // Max troops that can move (leaving 1 behind)
		onManeuver: (troops: number) => void;
		onCancel: () => void;
	}

	let { fromTerritory, toTerritory, availableTroops, onManeuver, onCancel }: Props = $props();

	let troopCount = $state(1);

	// Clamp troop count
	$effect(() => {
		if (troopCount > availableTroops) troopCount = availableTroops;
		if (troopCount < 1) troopCount = 1;
	});

	function handleConfirm() {
		onManeuver(troopCount);
	}

	function increment() {
		if (troopCount < availableTroops) troopCount++;
	}

	function decrement() {
		if (troopCount > 1) troopCount--;
	}
</script>

<div class="card p-4 min-w-72">
	<h3 class="heading-display text-lg text-risk-blue-400 mb-4 text-center">🚚 Maneuver Troops</h3>

	<!-- Route display -->
	<div class="flex items-center justify-center gap-4 mb-6">
		<div class="text-center">
			<div class="text-sm text-gray-400">From</div>
			<div class="font-semibold">{fromTerritory}</div>
		</div>
		<div class="text-2xl text-gray-500">→</div>
		<div class="text-center">
			<div class="text-sm text-gray-400">To</div>
			<div class="font-semibold">{toTerritory}</div>
		</div>
	</div>

	<!-- Troop count selector -->
	<div class="flex items-center justify-center gap-4 mb-4">
		<button
			class="w-10 h-10 rounded-full bg-gray-700 hover:bg-gray-600 text-xl font-bold disabled:opacity-50"
			onclick={decrement}
			disabled={troopCount <= 1}
		>
			−
		</button>

		<div class="text-center">
			<div class="text-4xl font-bold text-risk-blue-400">{troopCount}</div>
			<div class="text-xs text-gray-500">of {availableTroops} available</div>
		</div>

		<button
			class="w-10 h-10 rounded-full bg-gray-700 hover:bg-gray-600 text-xl font-bold disabled:opacity-50"
			onclick={increment}
			disabled={troopCount >= availableTroops}
		>
			+
		</button>
	</div>

	<!-- Quick buttons -->
	<div class="flex justify-center gap-2 mb-4">
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={() => (troopCount = 1)}
		>
			1
		</button>
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={() => (troopCount = Math.floor(availableTroops / 2))}
			disabled={availableTroops < 2}
		>
			Half
		</button>
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={() => (troopCount = availableTroops)}
		>
			All ({availableTroops})
		</button>
	</div>

	<!-- Actions -->
	<div class="flex gap-3">
		<button class="btn-secondary flex-1" onclick={onCancel}> Cancel </button>
		<button class="btn-primary flex-1" onclick={handleConfirm}> Move {troopCount} </button>
	</div>
</div>
