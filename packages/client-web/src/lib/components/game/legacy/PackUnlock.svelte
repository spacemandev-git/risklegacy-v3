<script lang="ts">
	import { fly, scale, fade } from 'svelte/transition';
	import { elasticOut, quintOut, backOut } from 'svelte/easing';

	interface PackContent {
		type: 'faction' | 'card' | 'sticker' | 'rule' | 'component';
		name: string;
		description: string;
		icon: string;
	}

	interface Props {
		/** Pack identifier */
		packId: string;
		/** Pack name */
		packName: string;
		/** What triggered the unlock */
		unlockReason: string;
		/** Contents revealed in the pack */
		contents: PackContent[];
		/** Whether to auto-play the reveal animation */
		autoReveal?: boolean;
		/** Callback when user acknowledges the pack */
		onAcknowledge: () => void;
	}

	let {
		packId: _packId,
		packName,
		unlockReason,
		contents,
		autoReveal = true,
		onAcknowledge
	}: Props = $props();

	// Animation states
	let showEnvelope = $state(true);
	let isOpening = $state(false);
	let showContents = $state(false);
	let revealedCount = $state(0);
	let allRevealed = $state(false);

	// Auto-reveal after mount
	$effect(() => {
		if (autoReveal) {
			setTimeout(() => openPack(), 1500);
		}
	});

	function openPack() {
		if (isOpening) return;
		isOpening = true;

		// Hide envelope, show contents
		setTimeout(() => {
			showEnvelope = false;
			showContents = true;

			// Reveal contents one by one
			revealContentsSequentially();
		}, 500);
	}

	function revealContentsSequentially() {
		const interval = setInterval(() => {
			revealedCount++;
			if (revealedCount >= contents.length) {
				clearInterval(interval);
				setTimeout(() => allRevealed = true, 500);
			}
		}, 600);
	}

	function getContentTypeColor(type: PackContent['type']): string {
		switch (type) {
			case 'faction': return 'text-purple-400 bg-purple-900/30';
			case 'card': return 'text-risk-blue-400 bg-risk-blue-900/30';
			case 'sticker': return 'text-green-400 bg-green-900/30';
			case 'rule': return 'text-risk-gold-400 bg-risk-gold-900/30';
			case 'component': return 'text-orange-400 bg-orange-900/30';
			default: return 'text-gray-400 bg-gray-900/30';
		}
	}
</script>

<div class="fixed inset-0 bg-black/95 flex items-center justify-center z-50 p-4" in:fade={{ duration: 300 }}>
	<div class="max-w-xl w-full text-center">
		<!-- Sealed Envelope -->
		{#if showEnvelope}
			<div
				class="relative inline-block cursor-pointer"
				onclick={openPack}
				in:scale={{ duration: 500, easing: backOut }}
				out:scale={{ duration: 300 }}
			>
				<!-- Envelope base -->
				<div
					class="w-64 h-48 bg-gradient-to-br from-gray-700 to-gray-800 rounded-lg shadow-2xl border-2 border-risk-gold-600 relative overflow-hidden"
					class:animate-pulse={!isOpening}
				>
					<!-- Wax seal -->
					<div class="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
						<div class="w-16 h-16 bg-risk-red-700 rounded-full flex items-center justify-center shadow-lg border-2 border-risk-red-900">
							<span class="text-2xl">⚔️</span>
						</div>
					</div>

					<!-- Corner decorations -->
					<div class="absolute top-2 left-2 text-risk-gold-500 text-sm">📜</div>
					<div class="absolute top-2 right-2 text-risk-gold-500 text-sm">📜</div>
					<div class="absolute bottom-2 left-2 text-risk-gold-500 text-sm">📜</div>
					<div class="absolute bottom-2 right-2 text-risk-gold-500 text-sm">📜</div>
				</div>

				<h2 class="heading-display text-2xl text-risk-gold-400 mt-6">
					{packName}
				</h2>
				<p class="text-gray-400 mt-2 text-sm">
					{unlockReason}
				</p>
				<p class="text-risk-gold-300 mt-4 text-sm animate-pulse">
					{isOpening ? 'Opening...' : 'Click to open'}
				</p>
			</div>
		{/if}

		<!-- Revealed Contents -->
		{#if showContents}
			<div in:fly={{ y: -50, duration: 500, easing: quintOut }}>
				<h2 class="heading-display text-3xl text-risk-gold-400 mb-2">
					Pack Opened!
				</h2>
				<p class="text-gray-400 mb-8">
					{packName} - {unlockReason}
				</p>

				<div class="grid gap-4 max-w-md mx-auto">
					{#each contents as content, i}
						{#if i < revealedCount}
							<div
								class={`p-4 rounded-xl border ${getContentTypeColor(content.type)} border-opacity-50`}
								in:scale={{ duration: 400, easing: elasticOut }}
							>
								<div class="flex items-center gap-4">
									<div class="text-4xl">{content.icon}</div>
									<div class="text-left flex-1">
										<div class="flex items-center gap-2">
											<h3 class="font-bold text-white">{content.name}</h3>
											<span class="text-xs uppercase opacity-60">
												{content.type}
											</span>
										</div>
										<p class="text-sm opacity-80 mt-1">
											{content.description}
										</p>
									</div>
								</div>
							</div>
						{/if}
					{/each}
				</div>

				{#if allRevealed}
					<div class="mt-8" in:fly={{ y: 20, duration: 300 }}>
						<button
							class="btn-gold px-8 py-3 text-lg"
							onclick={onAcknowledge}
						>
							Continue
						</button>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
