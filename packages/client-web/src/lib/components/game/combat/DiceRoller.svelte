<script lang="ts">
	import type { DiceComparison } from '@risklegacy/shared';
	import { DICE_ROLL_DURATION_MS } from '$lib/constants.js';

	interface Props {
		/** Attacker dice values */
		attackerDice: readonly number[];
		/** Defender dice values */
		defenderDice: readonly number[];
		/** Comparison results for each pair */
		comparisons: readonly DiceComparison[];
		/** Whether to animate the roll */
		animate?: boolean;
		/** Callback when animation completes */
		onAnimationComplete?: () => void;
	}

	let {
		attackerDice,
		defenderDice,
		comparisons,
		animate = false,
		onAnimationComplete
	}: Props = $props();

	// Animation state
	let showResults = $state(false);
	let animationPhase = $state<'rolling' | 'revealing' | 'complete'>('complete');

	// Track previous dice to detect new rolls
	let prevAttackerDice = $state<readonly number[]>([]);
	let prevDefenderDice = $state<readonly number[]>([]);

	// Effect to detect new dice and trigger animation
	$effect(() => {
		const attackerChanged = JSON.stringify(attackerDice) !== JSON.stringify(prevAttackerDice);
		const defenderChanged = JSON.stringify(defenderDice) !== JSON.stringify(prevDefenderDice);

		if ((attackerChanged || defenderChanged) && animate && attackerDice.length > 0) {
			prevAttackerDice = [...attackerDice];
			prevDefenderDice = [...defenderDice];
			triggerAnimation();
		} else if (!animate) {
			prevAttackerDice = [...attackerDice];
			prevDefenderDice = [...defenderDice];
			showResults = true;
			animationPhase = 'complete';
		}
	});

	function triggerAnimation() {
		showResults = false;
		animationPhase = 'rolling';

		// Roll phase
		setTimeout(() => {
			animationPhase = 'revealing';
			showResults = true;
		}, DICE_ROLL_DURATION_MS);

		// Complete phase
		setTimeout(() => {
			animationPhase = 'complete';
			onAnimationComplete?.();
		}, DICE_ROLL_DURATION_MS + 300);
	}

	// Sort dice for display (highest first)
	let sortedAttackerDice = $derived([...attackerDice].sort((a, b) => b - a));
	let sortedDefenderDice = $derived([...defenderDice].sort((a, b) => b - a));

	// Get winner for a specific attacker die index
	function getWinnerForIndex(index: number): 'attacker' | 'defender' | null {
		if (index >= comparisons.length) return null;
		return comparisons[index].winner;
	}

	// Generate random dice value for animation
	function getAnimatedValue(): number {
		return Math.floor(Math.random() * 6) + 1;
	}

	// Dot patterns for SVG dice faces
	const dotPatterns: Record<number, { cx: number; cy: number }[]> = {
		1: [{ cx: 24, cy: 24 }],
		2: [
			{ cx: 14, cy: 14 },
			{ cx: 34, cy: 34 }
		],
		3: [
			{ cx: 14, cy: 14 },
			{ cx: 24, cy: 24 },
			{ cx: 34, cy: 34 }
		],
		4: [
			{ cx: 14, cy: 14 },
			{ cx: 34, cy: 14 },
			{ cx: 14, cy: 34 },
			{ cx: 34, cy: 34 }
		],
		5: [
			{ cx: 14, cy: 14 },
			{ cx: 34, cy: 14 },
			{ cx: 24, cy: 24 },
			{ cx: 14, cy: 34 },
			{ cx: 34, cy: 34 }
		],
		6: [
			{ cx: 14, cy: 14 },
			{ cx: 34, cy: 14 },
			{ cx: 14, cy: 24 },
			{ cx: 34, cy: 24 },
			{ cx: 14, cy: 34 },
			{ cx: 34, cy: 34 }
		]
	};

	function getDots(value: number): { cx: number; cy: number }[] {
		return dotPatterns[Math.max(1, Math.min(6, value))] ?? dotPatterns[1];
	}
</script>

<div class="dice-roller">
	<!-- Attacker Dice -->
	<div class="dice-section attacker">
		<div class="section-label text-red-400">Attacker</div>
		<div class="dice-row">
			{#each sortedAttackerDice as value, i (i)}
				{@const winner = showResults ? getWinnerForIndex(i) : null}
				{@const displayValue = animationPhase === 'rolling' ? getAnimatedValue() : value}
				<div
					class="die-container"
					class:winner={winner === 'attacker'}
					class:loser={winner === 'defender'}
					class:rolling={animationPhase === 'rolling'}
				>
					<svg viewBox="0 0 48 48" class="die attacker-die">
						<rect
							x="2"
							y="2"
							width="44"
							height="44"
							rx="6"
							class="die-face"
							class:winner-glow={winner === 'attacker'}
						/>
						{#each getDots(displayValue) as dot (dot.cx + '-' + dot.cy)}
							<circle cx={dot.cx} cy={dot.cy} r="5" class="die-dot" />
						{/each}
					</svg>
					{#if winner}
						<div class="result-indicator" class:win={winner === 'attacker'} class:lose={winner === 'defender'}>
							{winner === 'attacker' ? '✓' : '✗'}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- VS Indicator -->
	<div class="vs-indicator">
		<span class="text-2xl font-bold text-gray-500">VS</span>
	</div>

	<!-- Defender Dice -->
	<div class="dice-section defender">
		<div class="section-label text-blue-400">Defender</div>
		<div class="dice-row">
			{#each sortedDefenderDice as value, i (i)}
				{@const winner = showResults ? getWinnerForIndex(i) : null}
				{@const displayValue = animationPhase === 'rolling' ? getAnimatedValue() : value}
				<div
					class="die-container"
					class:winner={winner === 'defender'}
					class:loser={winner === 'attacker'}
					class:rolling={animationPhase === 'rolling'}
				>
					<svg viewBox="0 0 48 48" class="die defender-die">
						<rect
							x="2"
							y="2"
							width="44"
							height="44"
							rx="6"
							class="die-face"
							class:winner-glow={winner === 'defender'}
						/>
						{#each getDots(displayValue) as dot (dot.cx + '-' + dot.cy)}
							<circle cx={dot.cx} cy={dot.cy} r="5" class="die-dot" />
						{/each}
					</svg>
					{#if winner}
						<div class="result-indicator" class:win={winner === 'defender'} class:lose={winner === 'attacker'}>
							{winner === 'defender' ? '✓' : '✗'}
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- Comparison Lines -->
	{#if showResults && comparisons.length > 0}
		<div class="comparison-summary">
			{#each comparisons as comparison, i (i)}
				<div class="comparison-row">
					<span class="die-value attacker" class:winner={comparison.winner === 'attacker'}>
						{comparison.attackerDie}
					</span>
					<span class="vs-text">vs</span>
					<span class="die-value defender" class:winner={comparison.winner === 'defender'}>
						{comparison.defenderDie}
					</span>
					<span class="comparison-result" class:attacker-win={comparison.winner === 'attacker'}>
						{comparison.winner === 'attacker' ? 'Attacker wins' : 'Defender wins'}
					</span>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.dice-roller {
		@apply flex flex-col items-center gap-4 p-4;
	}

	.dice-section {
		@apply flex flex-col items-center gap-2;
	}

	.section-label {
		@apply text-sm font-semibold uppercase tracking-wide;
	}

	.dice-row {
		@apply flex gap-3;
	}

	.die-container {
		@apply relative transition-all duration-200;
	}

	.die-container.rolling {
		animation: dice-shake 0.1s ease-in-out infinite;
	}

	.die-container.winner {
		@apply scale-110;
	}

	.die-container.loser {
		@apply opacity-60 scale-95;
	}

	.die {
		@apply w-14 h-14 drop-shadow-lg;
	}

	.attacker-die .die-face {
		@apply fill-red-500 stroke-red-700;
		stroke-width: 2;
	}

	.attacker-die .die-dot {
		@apply fill-white;
	}

	.defender-die .die-face {
		@apply fill-white stroke-gray-400;
		stroke-width: 2;
	}

	.defender-die .die-dot {
		@apply fill-gray-800;
	}

	.die-face.winner-glow {
		filter: drop-shadow(0 0 8px currentColor);
	}

	.attacker-die .die-face.winner-glow {
		filter: drop-shadow(0 0 8px #ef4444);
	}

	.defender-die .die-face.winner-glow {
		filter: drop-shadow(0 0 8px #3b82f6);
	}

	.result-indicator {
		@apply absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold;
	}

	.result-indicator.win {
		@apply bg-green-500 text-white;
	}

	.result-indicator.lose {
		@apply bg-red-600 text-white;
	}

	.vs-indicator {
		@apply py-2;
	}

	.comparison-summary {
		@apply mt-4 space-y-2 text-sm;
	}

	.comparison-row {
		@apply flex items-center gap-2 justify-center;
	}

	.die-value {
		@apply w-8 h-8 rounded flex items-center justify-center font-bold;
	}

	.die-value.attacker {
		@apply bg-red-500/20 text-red-400;
	}

	.die-value.defender {
		@apply bg-blue-500/20 text-blue-400;
	}

	.die-value.winner {
		@apply ring-2 ring-green-500;
	}

	.vs-text {
		@apply text-gray-500;
	}

	.comparison-result {
		@apply ml-2 text-xs px-2 py-1 rounded;
	}

	.comparison-result.attacker-win {
		@apply bg-red-500/20 text-red-400;
	}

	.comparison-result:not(.attacker-win) {
		@apply bg-blue-500/20 text-blue-400;
	}

	@keyframes dice-shake {
		0%, 100% {
			transform: translate(0, 0) rotate(0deg);
		}
		25% {
			transform: translate(-2px, 1px) rotate(-5deg);
		}
		50% {
			transform: translate(2px, -1px) rotate(5deg);
		}
		75% {
			transform: translate(-1px, 2px) rotate(-3deg);
		}
	}
</style>
