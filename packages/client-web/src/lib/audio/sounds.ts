/**
 * Sound Effects Module
 *
 * Manages game audio using Web Audio API.
 * Supports volume control, muting, and preloading.
 */

// Sound effect types
export type SoundEffect =
	| 'dice_roll'
	| 'dice_hit'
	| 'attack'
	| 'victory'
	| 'defeat'
	| 'turn_start'
	| 'card_draw'
	| 'card_play'
	| 'button_click'
	| 'button_hover'
	| 'error'
	| 'success'
	| 'notification'
	| 'chat_message'
	| 'player_join'
	| 'player_leave'
	| 'game_start'
	| 'territory_capture'
	| 'missile_launch'
	| 'pack_open';

// Sound file paths (relative to /static/sounds/)
const SOUND_PATHS: Record<SoundEffect, string> = {
	dice_roll: 'dice-roll.mp3',
	dice_hit: 'dice-hit.mp3',
	attack: 'attack.mp3',
	victory: 'victory.mp3',
	defeat: 'defeat.mp3',
	turn_start: 'turn-start.mp3',
	card_draw: 'card-draw.mp3',
	card_play: 'card-play.mp3',
	button_click: 'button-click.mp3',
	button_hover: 'button-hover.mp3',
	error: 'error.mp3',
	success: 'success.mp3',
	notification: 'notification.mp3',
	chat_message: 'chat.mp3',
	player_join: 'player-join.mp3',
	player_leave: 'player-leave.mp3',
	game_start: 'game-start.mp3',
	territory_capture: 'territory-capture.mp3',
	missile_launch: 'missile.mp3',
	pack_open: 'pack-open.mp3'
};

// Audio state
interface AudioState {
	context: AudioContext | null;
	buffers: Map<SoundEffect, AudioBuffer>;
	enabled: boolean;
	masterVolume: number;
	sfxVolume: number;
	musicVolume: number;
	loaded: boolean;
}

const state: AudioState = {
	context: null,
	buffers: new Map(),
	enabled: true,
	masterVolume: 1.0,
	sfxVolume: 0.8,
	musicVolume: 0.5,
	loaded: false
};

/**
 * Initialize the audio context
 */
export function initAudio(): void {
	if (state.context) return;

	try {
		state.context = new AudioContext();
	} catch {
		console.warn('Web Audio API not supported');
	}
}

/**
 * Resume audio context (needed after user interaction)
 */
export async function resumeAudio(): Promise<void> {
	if (state.context?.state === 'suspended') {
		await state.context.resume();
	}
}

/**
 * Preload all sound effects
 */
export async function preloadSounds(onProgress?: (progress: number) => void): Promise<void> {
	if (state.loaded || !state.context) return;

	const sounds = Object.entries(SOUND_PATHS);
	let loadedCount = 0;

	await Promise.all(
		sounds.map(async ([effect, path]) => {
			try {
				const response = await fetch(`/sounds/${path}`);
				if (!response.ok) {
					console.warn(`Failed to load sound: ${effect}`);
					return;
				}
				const arrayBuffer = await response.arrayBuffer();
				const audioBuffer = await state.context!.decodeAudioData(arrayBuffer);
				state.buffers.set(effect as SoundEffect, audioBuffer);
			} catch (err) {
				console.warn(`Error loading sound ${effect}:`, err);
			} finally {
				loadedCount++;
				onProgress?.(loadedCount / sounds.length);
			}
		})
	);

	state.loaded = true;
}

/**
 * Play a sound effect
 */
export function playSound(effect: SoundEffect, options: {
	volume?: number;
	pitch?: number;
	loop?: boolean;
} = {}): void {
	if (!state.enabled || !state.context) return;

	const buffer = state.buffers.get(effect);
	if (!buffer) {
		console.warn(`Sound not loaded: ${effect}`);
		return;
	}

	// Resume context if needed
	if (state.context.state === 'suspended') {
		state.context.resume();
	}

	// Create source node
	const source = state.context.createBufferSource();
	source.buffer = buffer;
	source.loop = options.loop ?? false;

	// Apply pitch
	if (options.pitch) {
		source.playbackRate.value = options.pitch;
	}

	// Create gain node for volume control
	const gainNode = state.context.createGain();
	const effectiveVolume = (options.volume ?? 1.0) * state.sfxVolume * state.masterVolume;
	gainNode.gain.value = effectiveVolume;

	// Connect nodes
	source.connect(gainNode);
	gainNode.connect(state.context.destination);

	// Play
	source.start(0);
}

/**
 * Play randomized dice roll sound
 */
export function playDiceRoll(diceCount: number = 1): void {
	// Add slight randomization for multiple dice
	for (let i = 0; i < diceCount; i++) {
		setTimeout(() => {
			playSound('dice_roll', {
				pitch: 0.9 + Math.random() * 0.2
			});
		}, i * 50);
	}
}

/**
 * Play dice hit sound when dice land
 */
export function playDiceHit(): void {
	playSound('dice_hit', {
		pitch: 0.95 + Math.random() * 0.1
	});
}

/**
 * Set master volume
 */
export function setMasterVolume(volume: number): void {
	state.masterVolume = Math.max(0, Math.min(1, volume));
}

/**
 * Set SFX volume
 */
export function setSfxVolume(volume: number): void {
	state.sfxVolume = Math.max(0, Math.min(1, volume));
}

/**
 * Set music volume
 */
export function setMusicVolume(volume: number): void {
	state.musicVolume = Math.max(0, Math.min(1, volume));
}

/**
 * Toggle sound on/off
 */
export function toggleSound(enabled?: boolean): boolean {
	state.enabled = enabled ?? !state.enabled;
	return state.enabled;
}

/**
 * Check if sound is enabled
 */
export function isSoundEnabled(): boolean {
	return state.enabled;
}

/**
 * Get current volumes
 */
export function getVolumes(): { master: number; sfx: number; music: number } {
	return {
		master: state.masterVolume,
		sfx: state.sfxVolume,
		music: state.musicVolume
	};
}

/**
 * Check if sounds are loaded
 */
export function areSoundsLoaded(): boolean {
	return state.loaded;
}
