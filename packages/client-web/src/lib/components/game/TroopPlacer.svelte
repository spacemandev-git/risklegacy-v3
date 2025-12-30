<script lang="ts">
	interface Props {
		territoryName: string;
		currentTroops: number;
		troopsToPlace: number;
		maxPlaceable: number;
		onPlace: (count: number) => void;
		onCancel: () => void;
	}

	let {
		territoryName,
		currentTroops,
		troopsToPlace: _troopsToPlace,
		maxPlaceable,
		onPlace,
		onCancel
	}: Props = $props();

	// troopsToPlace is available for UI display if needed
	void _troopsToPlace;

	let placeCount = $state(1);

	// Clamp place count to valid range
	$effect(() => {
		if (placeCount > maxPlaceable) placeCount = maxPlaceable;
		if (placeCount < 1) placeCount = 1;
	});

	function handleConfirm() {
		onPlace(placeCount);
	}

	function increment() {
		if (placeCount < maxPlaceable) placeCount++;
	}

	function decrement() {
		if (placeCount > 1) placeCount--;
	}

	function setMax() {
		placeCount = maxPlaceable;
	}
</script>

<div class="card p-4 min-w-64">
	<h3 class="heading-display text-lg text-risk-gold-400 mb-4 text-center">Place Troops</h3>

	<!-- Territory info -->
	<div class="text-center mb-4">
		<div class="text-lg font-semibold">{territoryName}</div>
		<div class="text-sm text-gray-400">
			Current troops: <span class="text-risk-blue-400">{currentTroops}</span>
		</div>
	</div>

	<!-- Troop count selector -->
	<div class="flex items-center justify-center gap-4 mb-4">
		<button
			class="w-10 h-10 rounded-full bg-gray-700 hover:bg-gray-600 text-xl font-bold disabled:opacity-50"
			onclick={decrement}
			disabled={placeCount <= 1}
		>
			−
		</button>

		<div class="text-center">
			<div class="text-4xl font-bold text-risk-blue-400">{placeCount}</div>
			<div class="text-xs text-gray-500">of {maxPlaceable} available</div>
		</div>

		<button
			class="w-10 h-10 rounded-full bg-gray-700 hover:bg-gray-600 text-xl font-bold disabled:opacity-50"
			onclick={increment}
			disabled={placeCount >= maxPlaceable}
		>
			+
		</button>
	</div>

	<!-- Quick buttons -->
	<div class="flex justify-center gap-2 mb-4">
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={() => (placeCount = 1)}
		>
			1
		</button>
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={() => (placeCount = Math.min(5, maxPlaceable))}
			disabled={maxPlaceable < 5}
		>
			5
		</button>
		<button
			class="px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 rounded"
			onclick={setMax}
		>
			All ({maxPlaceable})
		</button>
	</div>

	<!-- Result preview -->
	<div class="text-center text-sm text-gray-400 mb-4">
		After placement: <span class="text-risk-blue-400 font-bold">{currentTroops + placeCount}</span>
		troops
	</div>

	<!-- Actions -->
	<div class="flex gap-3">
		<button class="btn-secondary flex-1" onclick={onCancel}> Cancel </button>
		<button class="btn-primary flex-1" onclick={handleConfirm}> Place {placeCount} </button>
	</div>
</div>
