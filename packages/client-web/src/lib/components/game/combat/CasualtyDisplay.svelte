<script lang="ts">
	import { COMBAT_CASUALTY_DURATION_MS } from '$lib/constants.js';

	interface Props {
		/** Current troop count */
		troops: number;
		/** Casualties this round */
		casualties: number;
		/** Side identifier */
		side: 'attacker' | 'defender';
		/** Whether to show the loss animation */
		showAnimation?: boolean;
		/** Optional label */
		label?: string;
	}

	let { troops, casualties, side, showAnimation = false, label }: Props = $props();

	// Animation state
	let isAnimating = $state(false);
	let animatedCasualties = $state(0);
	let prevCasualties = $state(0);

	// Trigger animation when casualties change
	$effect(() => {
		if (showAnimation && casualties > 0 && casualties !== prevCasualties) {
			prevCasualties = casualties;
			triggerAnimation(casualties);
		} else if (!showAnimation) {
			prevCasualties = casualties;
			animatedCasualties = 0;
		}
	});

	function triggerAnimation(newCasualties: number) {
		animatedCasualties = newCasualties;
		isAnimating = true;

		setTimeout(() => {
			isAnimating = false;
		}, COMBAT_CASUALTY_DURATION_MS + 500);
	}

	// Create array for skull icons
	let casualtyIcons = $derived(
		Array.from({ length: Math.min(animatedCasualties, 5) }, (_, i) => i)
	);
</script>

<div class="casualty-display" class:attacker={side === 'attacker'} class:defender={side === 'defender'}>
	{#if label}
		<div class="label">{label}</div>
	{/if}

	<!-- Troop count display -->
	<div class="troop-section">
		<div class="troop-count" class:animating={isAnimating}>
			<span class="count">{troops}</span>
			<span class="troop-icon">🎖️</span>
		</div>

		{#if isAnimating && animatedCasualties > 0}
			<div class="casualty-indicator">
				<span class="casualty-value">-{animatedCasualties}</span>
				<div class="casualty-icons">
					{#each casualtyIcons as idx (idx)}
						<span
							class="skull-icon"
							style="animation-delay: {idx * 80}ms"
						>
							💀
						</span>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	<!-- Visual troop representation -->
	<div class="troop-visual">
		{#each Array.from({ length: Math.min(troops + (isAnimating ? animatedCasualties : 0), 10) }, (_, i) => i) as idx (idx)}
			{@const isLost = isAnimating && idx >= troops}
			<div
				class="troop-marker"
				class:lost={isLost}
				class:attacker={side === 'attacker'}
				class:defender={side === 'defender'}
				style={isLost ? `animation-delay: ${(idx - troops) * 100}ms` : ''}
			>
				{#if isLost}
					<span class="loss-x">✕</span>
				{/if}
			</div>
		{/each}
		{#if troops + (isAnimating ? animatedCasualties : 0) > 10}
			<span class="more-troops">+{troops + (isAnimating ? animatedCasualties : 0) - 10}</span>
		{/if}
	</div>
</div>

<style>
	.casualty-display {
		@apply flex flex-col items-center gap-2 p-3 rounded-lg;
	}

	.casualty-display.attacker {
		@apply bg-red-500/10 border border-red-500/30;
	}

	.casualty-display.defender {
		@apply bg-blue-500/10 border border-blue-500/30;
	}

	.label {
		@apply text-sm font-semibold uppercase tracking-wide text-gray-400;
	}

	.troop-section {
		@apply relative flex flex-col items-center;
	}

	.troop-count {
		@apply flex items-center gap-2 text-3xl font-bold transition-all duration-200;
	}

	.troop-count.animating {
		@apply scale-90;
	}

	.attacker .troop-count {
		@apply text-red-400;
	}

	.defender .troop-count {
		@apply text-blue-400;
	}

	.count {
		@apply tabular-nums;
	}

	.troop-icon {
		@apply text-2xl;
	}

	.casualty-indicator {
		@apply absolute -right-16 top-0 flex flex-col items-center;
		animation: casualty-appear 0.3s ease-out;
	}

	.casualty-value {
		@apply text-xl font-bold text-red-500;
		animation: casualty-bounce 0.5s ease-out;
	}

	.casualty-icons {
		@apply flex gap-1 mt-1;
	}

	.skull-icon {
		@apply text-lg;
		animation: skull-fade 0.6s ease-out forwards;
		opacity: 0;
	}

	.troop-visual {
		@apply flex flex-wrap gap-1 justify-center max-w-32;
	}

	.troop-marker {
		@apply w-5 h-5 rounded-full relative transition-all duration-200;
	}

	.troop-marker.attacker {
		@apply bg-red-500 border-2 border-red-700;
	}

	.troop-marker.defender {
		@apply bg-blue-500 border-2 border-blue-700;
	}

	.troop-marker.lost {
		animation: troop-lost 0.5s ease-out forwards;
	}

	.loss-x {
		@apply absolute inset-0 flex items-center justify-center text-white font-bold text-xs;
		animation: x-appear 0.3s ease-out forwards;
	}

	.more-troops {
		@apply text-xs text-gray-500 ml-1;
	}

	@keyframes casualty-appear {
		from {
			opacity: 0;
			transform: translateX(-10px);
		}
		to {
			opacity: 1;
			transform: translateX(0);
		}
	}

	@keyframes casualty-bounce {
		0%, 100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.3);
		}
	}

	@keyframes skull-fade {
		0% {
			opacity: 0;
			transform: scale(0) rotate(-180deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.2) rotate(0deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes troop-lost {
		0% {
			transform: scale(1);
			opacity: 1;
		}
		50% {
			transform: scale(1.2);
			background-color: #ef4444;
		}
		100% {
			transform: scale(0.8);
			opacity: 0.3;
			background-color: #374151;
		}
	}

	@keyframes x-appear {
		from {
			opacity: 0;
			transform: scale(0);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
</style>
