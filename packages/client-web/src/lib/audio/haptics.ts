/**
 * Haptic Feedback Module
 *
 * Provides haptic feedback on supported devices.
 * Falls back gracefully when not available.
 */

// Haptic pattern types
export type HapticPattern = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

// Pattern definitions (duration in ms, then pause, alternating)
const PATTERNS: Record<HapticPattern, number[]> = {
	light: [10],
	medium: [20],
	heavy: [40],
	success: [10, 50, 10],
	warning: [30, 30, 30],
	error: [50, 50, 50, 50, 50],
	selection: [5]
};

// Haptic state
interface HapticState {
	enabled: boolean;
	supported: boolean;
}

const state: HapticState = {
	enabled: true,
	supported: false
};

/**
 * Check for haptic support
 */
export function checkHapticSupport(): boolean {
	// Check for Vibration API
	if ('vibrate' in navigator) {
		state.supported = true;
		return true;
	}

	// Check for iOS haptic feedback (UIImpactFeedbackGenerator via webkit)
	if ('ontouchstart' in window) {
		// iOS Safari may support haptics through AudioContext
		state.supported = true;
		return true;
	}

	state.supported = false;
	return false;
}

/**
 * Initialize haptics
 */
export function initHaptics(): void {
	checkHapticSupport();
}

/**
 * Trigger haptic feedback
 */
export function haptic(pattern: HapticPattern = 'light'): void {
	if (!state.enabled || !state.supported) return;

	const patternData = PATTERNS[pattern];

	try {
		// Use Vibration API
		if ('vibrate' in navigator) {
			navigator.vibrate(patternData);
		}
	} catch {
		// Silently fail - haptics are optional
	}
}

/**
 * Trigger a light tap
 */
export function tapLight(): void {
	haptic('light');
}

/**
 * Trigger a medium tap
 */
export function tapMedium(): void {
	haptic('medium');
}

/**
 * Trigger a heavy tap
 */
export function tapHeavy(): void {
	haptic('heavy');
}

/**
 * Trigger success feedback
 */
export function hapticSuccess(): void {
	haptic('success');
}

/**
 * Trigger warning feedback
 */
export function hapticWarning(): void {
	haptic('warning');
}

/**
 * Trigger error feedback
 */
export function hapticError(): void {
	haptic('error');
}

/**
 * Trigger selection feedback (very light)
 */
export function hapticSelection(): void {
	haptic('selection');
}

/**
 * Toggle haptic feedback
 */
export function toggleHaptics(enabled?: boolean): boolean {
	state.enabled = enabled ?? !state.enabled;
	return state.enabled;
}

/**
 * Check if haptics are enabled
 */
export function areHapticsEnabled(): boolean {
	return state.enabled;
}

/**
 * Check if haptics are supported
 */
export function areHapticsSupported(): boolean {
	return state.supported;
}

/**
 * Custom vibration pattern
 */
export function vibratePattern(pattern: number[]): void {
	if (!state.enabled || !state.supported) return;

	try {
		if ('vibrate' in navigator) {
			navigator.vibrate(pattern);
		}
	} catch {
		// Silently fail
	}
}

/**
 * Stop any ongoing vibration
 */
export function stopVibration(): void {
	try {
		if ('vibrate' in navigator) {
			navigator.vibrate(0);
		}
	} catch {
		// Silently fail
	}
}
