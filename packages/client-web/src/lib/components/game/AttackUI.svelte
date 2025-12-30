<script lang="ts">
	interface Props {
		attackerTerritory: string;
		defenderTerritory: string;
		attackerTroops: number;
		defenderTroops: number;
		maxDice: 1 | 2 | 3;
		onAttack: (diceCount: 1 | 2 | 3) => void;
		onCancel: () => void;
	}

	let {
		attackerTerritory,
		defenderTerritory,
		attackerTroops,
		defenderTroops,
		maxDice,
		onAttack,
		onCancel
	}: Props = $props();

	let selectedDice = $state<1 | 2 | 3>(maxDice);

	// Calculate odds (simplified)
	let winOdds = $derived(() => {
		// Very simplified odds calculation
		const attackBonus = selectedDice * 10;
		const defendBonus = defenderTroops * 5;
		const base = 50 + attackBonus - defendBonus;
		return Math.min(95, Math.max(5, base));
	});

	function handleAttack() {
		onAttack(selectedDice);
	}
</script>

<div class="card p-4 min-w-80">
	<h3 class="heading-display text-lg text-risk-red-400 mb-4 text-center">⚔️ Declare Attack</h3>

	<!-- Battle preview -->
	<div class="flex items-center justify-between mb-6">
		<!-- Attacker -->
		<div class="text-center flex-1">
			<div class="text-sm text-gray-400 mb-1">Attacking From</div>
			<div class="font-semibold text-risk-blue-400">{attackerTerritory}</div>
			<div class="text-2xl font-bold">{attackerTroops}</div>
			<div class="text-xs text-gray-500">troops</div>
		</div>

		<!-- VS -->
		<div class="text-2xl text-gray-500 px-4">→</div>

		<!-- Defender -->
		<div class="text-center flex-1">
			<div class="text-sm text-gray-400 mb-1">Defending</div>
			<div class="font-semibold text-risk-red-400">{defenderTerritory}</div>
			<div class="text-2xl font-bold">{defenderTroops}</div>
			<div class="text-xs text-gray-500">troops</div>
		</div>
	</div>

	<!-- Dice selection -->
	<div class="mb-6">
		<div class="text-sm text-gray-400 mb-2 text-center">Attack with how many dice?</div>
		<div class="flex justify-center gap-3">
			{#each [1, 2, 3] as dice (dice)}
				<button
					class="w-14 h-14 rounded-lg border-2 flex flex-col items-center justify-center transition-all"
					class:border-risk-red-500={selectedDice === dice}
					class:bg-risk-red-900={selectedDice === dice}
					class:border-gray-600={selectedDice !== dice}
					class:bg-gray-800={selectedDice !== dice}
					class:opacity-50={dice > maxDice}
					disabled={dice > maxDice}
					onclick={() => (selectedDice = dice as 1 | 2 | 3)}
				>
					<span class="text-xl">🎲</span>
					<span class="text-xs">{dice}</span>
				</button>
			{/each}
		</div>
		{#if maxDice < 3}
			<div class="text-xs text-gray-500 text-center mt-2">
				Need {4 - maxDice} more troops to use {maxDice + 1} dice
			</div>
		{/if}
	</div>

	<!-- Odds display (simplified) -->
	<div class="mb-6 text-center">
		<div class="text-sm text-gray-400 mb-1">Estimated Success</div>
		<div class="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
			<div
				class="h-full transition-all duration-300"
				class:bg-green-500={winOdds() >= 60}
				class:bg-yellow-500={winOdds() >= 40 && winOdds() < 60}
				class:bg-red-500={winOdds() < 40}
				style="width: {winOdds()}%"
			></div>
		</div>
		<div class="text-xs text-gray-500 mt-1">{winOdds()}%</div>
	</div>

	<!-- Actions -->
	<div class="flex gap-3">
		<button class="btn-secondary flex-1" onclick={onCancel}> Cancel </button>
		<button class="btn-primary flex-1 bg-risk-red-600 hover:bg-risk-red-700" onclick={handleAttack}>
			⚔️ Attack!
		</button>
	</div>
</div>
