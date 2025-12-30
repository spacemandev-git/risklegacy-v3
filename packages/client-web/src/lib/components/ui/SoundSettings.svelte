<script lang="ts">
	import {
		isSoundEnabled,
		toggleSound,
		getVolumes,
		setMasterVolume,
		setSfxVolume,
		setMusicVolume,
		playSound
	} from '$lib/audio/sounds.js';
	import {
		areHapticsEnabled,
		areHapticsSupported,
		toggleHaptics,
		hapticSelection
	} from '$lib/audio/haptics.js';

	// State
	let soundEnabled = $state(isSoundEnabled());
	let hapticsEnabled = $state(areHapticsEnabled());
	let hapticsSupported = $state(areHapticsSupported());
	let volumes = $state(getVolumes());

	function handleToggleSound() {
		soundEnabled = toggleSound();
		if (soundEnabled) {
			playSound('button_click');
		}
	}

	function handleToggleHaptics() {
		hapticsEnabled = toggleHaptics();
		if (hapticsEnabled) {
			hapticSelection();
		}
	}

	function handleMasterVolume(e: Event) {
		const value = (e.target as HTMLInputElement).valueAsNumber / 100;
		setMasterVolume(value);
		volumes = getVolumes();
		playSound('button_click', { volume: 0.5 });
	}

	function handleSfxVolume(e: Event) {
		const value = (e.target as HTMLInputElement).valueAsNumber / 100;
		setSfxVolume(value);
		volumes = getVolumes();
		playSound('button_click', { volume: 0.5 });
	}

	function handleMusicVolume(e: Event) {
		const value = (e.target as HTMLInputElement).valueAsNumber / 100;
		setMusicVolume(value);
		volumes = getVolumes();
	}
</script>

<div class="space-y-6">
	<h3 class="heading-display text-lg text-white">Sound & Haptics</h3>

	<!-- Sound Toggle -->
	<div class="flex items-center justify-between">
		<div>
			<div class="text-white font-medium">Sound Effects</div>
			<div class="text-sm text-gray-400">Enable game sounds</div>
		</div>
		<button
			class="w-14 h-8 rounded-full transition-colors relative {soundEnabled ? 'bg-risk-blue-600' : 'bg-gray-600'}"
			onclick={handleToggleSound}
			aria-pressed={soundEnabled}
		>
			<span
				class="absolute top-1 left-1 w-6 h-6 bg-white rounded-full transition-transform {soundEnabled ? 'translate-x-6' : ''}"
			></span>
		</button>
	</div>

	<!-- Volume Sliders -->
	{#if soundEnabled}
		<div class="space-y-4 pl-4 border-l-2 border-gray-700">
			<!-- Master Volume -->
			<div>
				<div class="flex justify-between text-sm mb-2">
					<span class="text-gray-300">Master Volume</span>
					<span class="text-gray-400">{Math.round(volumes.master * 100)}%</span>
				</div>
				<input
					type="range"
					min="0"
					max="100"
					value={volumes.master * 100}
					onchange={handleMasterVolume}
					class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
				/>
			</div>

			<!-- SFX Volume -->
			<div>
				<div class="flex justify-between text-sm mb-2">
					<span class="text-gray-300">Sound Effects</span>
					<span class="text-gray-400">{Math.round(volumes.sfx * 100)}%</span>
				</div>
				<input
					type="range"
					min="0"
					max="100"
					value={volumes.sfx * 100}
					onchange={handleSfxVolume}
					class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
				/>
			</div>

			<!-- Music Volume -->
			<div>
				<div class="flex justify-between text-sm mb-2">
					<span class="text-gray-300">Music</span>
					<span class="text-gray-400">{Math.round(volumes.music * 100)}%</span>
				</div>
				<input
					type="range"
					min="0"
					max="100"
					value={volumes.music * 100}
					onchange={handleMusicVolume}
					class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
				/>
			</div>
		</div>
	{/if}

	<!-- Haptics Toggle (Mobile Only) -->
	{#if hapticsSupported}
		<div class="flex items-center justify-between">
			<div>
				<div class="text-white font-medium">Haptic Feedback</div>
				<div class="text-sm text-gray-400">Vibration on interactions</div>
			</div>
			<button
				class="w-14 h-8 rounded-full transition-colors relative {hapticsEnabled ? 'bg-risk-blue-600' : 'bg-gray-600'}"
				onclick={handleToggleHaptics}
				aria-pressed={hapticsEnabled}
			>
				<span
					class="absolute top-1 left-1 w-6 h-6 bg-white rounded-full transition-transform {hapticsEnabled ? 'translate-x-6' : ''}"
				></span>
			</button>
		</div>
	{/if}
</div>
