/**
 * DiceAnimation - PixiJS dice rolling animation effect
 *
 * Creates an animated 3D-style tumbling dice effect with configurable colors
 * and final values. Supports attacker (red) and defender (white) dice.
 */

import { Container, Graphics, Ticker } from 'pixi.js';
import { DICE_ROLL_DURATION_MS } from '$lib/constants.js';

/**
 * Dice configuration
 */
const DICE_CONFIG = {
	/** Size of each die */
	dieSize: 48,
	/** Corner radius */
	cornerRadius: 8,
	/** Dot radius */
	dotRadius: 4,
	/** Spacing between dice */
	spacing: 12,
	/** Animation frames */
	rollFrameCount: 12,
	/** Attacker colors */
	attackerFill: 0xef4444,
	attackerDot: 0xffffff,
	/** Defender colors */
	defenderFill: 0xffffff,
	defenderDot: 0x1f2937,
	/** Border color */
	borderColor: 0x1f2937,
	borderWidth: 2,
	/** Shadow offset */
	shadowOffset: 3,
	shadowColor: 0x000000,
	shadowAlpha: 0.3
} as const;

/**
 * Dot positions for each die face (1-6)
 * Positions are relative to die center, scaled by die size
 */
const DOT_PATTERNS: Record<number, { x: number; y: number }[]> = {
	1: [{ x: 0, y: 0 }],
	2: [
		{ x: -0.25, y: -0.25 },
		{ x: 0.25, y: 0.25 }
	],
	3: [
		{ x: -0.25, y: -0.25 },
		{ x: 0, y: 0 },
		{ x: 0.25, y: 0.25 }
	],
	4: [
		{ x: -0.25, y: -0.25 },
		{ x: 0.25, y: -0.25 },
		{ x: -0.25, y: 0.25 },
		{ x: 0.25, y: 0.25 }
	],
	5: [
		{ x: -0.25, y: -0.25 },
		{ x: 0.25, y: -0.25 },
		{ x: 0, y: 0 },
		{ x: -0.25, y: 0.25 },
		{ x: 0.25, y: 0.25 }
	],
	6: [
		{ x: -0.25, y: -0.25 },
		{ x: 0.25, y: -0.25 },
		{ x: -0.25, y: 0 },
		{ x: 0.25, y: 0 },
		{ x: -0.25, y: 0.25 },
		{ x: 0.25, y: 0.25 }
	]
};

export type DiceType = 'attacker' | 'defender';

export interface DiceAnimationOptions {
	/** Type of dice (attacker = red, defender = white) */
	type: DiceType;
	/** Final values to show after animation */
	finalValues: readonly number[];
	/** Animation duration in ms */
	duration?: number;
	/** Callback when animation completes */
	onComplete?: () => void;
	/** Callback for sound effect hook */
	onRollSound?: () => void;
}

/**
 * Single animated die
 */
class AnimatedDie {
	readonly container: Container;
	private graphics: Graphics;
	private shadow: Graphics;

	private currentValue: number = 1;
	private type: DiceType;
	private isAnimating = false;
	private animationStartTime = 0;
	private animationDuration = DICE_ROLL_DURATION_MS;
	private finalValue: number = 1;

	// Animation state
	private scaleX = 1;
	private scaleY = 1;
	private offsetY = 0;

	constructor(type: DiceType) {
		this.type = type;

		// Create container
		this.container = new Container({ label: `die-${type}` });

		// Create shadow
		this.shadow = new Graphics();
		this.shadow.label = 'shadow';
		this.shadow.alpha = DICE_CONFIG.shadowAlpha;
		this.container.addChild(this.shadow);

		// Create main graphics
		this.graphics = new Graphics();
		this.graphics.label = 'face';
		this.container.addChild(this.graphics);

		// Initial draw
		this.drawDie(1);
	}

	/**
	 * Draws the die face with given value
	 */
	private drawDie(value: number): void {
		const size = DICE_CONFIG.dieSize;
		const halfSize = size / 2;
		const fillColor = this.type === 'attacker' ? DICE_CONFIG.attackerFill : DICE_CONFIG.defenderFill;
		const dotColor = this.type === 'attacker' ? DICE_CONFIG.attackerDot : DICE_CONFIG.defenderDot;

		// Draw shadow
		this.shadow.clear();
		this.shadow.roundRect(
			-halfSize + DICE_CONFIG.shadowOffset,
			-halfSize + DICE_CONFIG.shadowOffset,
			size,
			size,
			DICE_CONFIG.cornerRadius
		);
		this.shadow.fill({ color: DICE_CONFIG.shadowColor });

		// Draw die face
		this.graphics.clear();
		this.graphics.roundRect(-halfSize, -halfSize, size, size, DICE_CONFIG.cornerRadius);
		this.graphics.fill({ color: fillColor });
		this.graphics.stroke({
			color: DICE_CONFIG.borderColor,
			width: DICE_CONFIG.borderWidth
		});

		// Draw dots
		const dotPositions = DOT_PATTERNS[Math.max(1, Math.min(6, value))] ?? DOT_PATTERNS[1];
		for (const pos of dotPositions) {
			const x = pos.x * size;
			const y = pos.y * size;
			this.graphics.circle(x, y, DICE_CONFIG.dotRadius);
			this.graphics.fill({ color: dotColor });
		}

		this.currentValue = value;
	}

	/**
	 * Starts the roll animation
	 */
	startAnimation(finalValue: number, duration: number): void {
		this.finalValue = finalValue;
		this.animationDuration = duration;
		this.animationStartTime = performance.now();
		this.isAnimating = true;
	}

	/**
	 * Updates animation state
	 */
	update(): boolean {
		if (!this.isAnimating) return false;

		const elapsed = performance.now() - this.animationStartTime;
		const progress = Math.min(elapsed / this.animationDuration, 1);

		// Ease-out cubic for smooth deceleration
		const easeOut = 1 - Math.pow(1 - progress, 3);

		// Rolling effect - decreasing frequency as animation progresses
		const rollSpeed = (1 - easeOut) * 20 + 2;
		const rollPhase = (elapsed / 50) * rollSpeed;

		// Show random values during animation, final value at end
		if (progress < 0.9) {
			const randomValue = Math.floor(rollPhase % 6) + 1;
			if (randomValue !== this.currentValue) {
				this.drawDie(randomValue);
			}
		} else if (this.currentValue !== this.finalValue) {
			this.drawDie(this.finalValue);
		}

		// 3D tumble effect using scale distortion
		const tumblePhase = rollPhase * 0.5;
		const tumbleIntensity = (1 - easeOut) * 0.3;
		this.scaleX = 1 + Math.sin(tumblePhase) * tumbleIntensity;
		this.scaleY = 1 + Math.cos(tumblePhase * 1.3) * tumbleIntensity;

		// Bounce effect
		const bouncePhase = progress * Math.PI * 3;
		const bounceIntensity = (1 - progress) * 15;
		this.offsetY = -Math.abs(Math.sin(bouncePhase)) * bounceIntensity;

		// Apply transforms
		this.graphics.scale.set(this.scaleX, this.scaleY);
		this.graphics.position.y = this.offsetY;
		this.shadow.position.y = this.offsetY;

		if (progress >= 1) {
			this.isAnimating = false;
			// Reset transforms
			this.graphics.scale.set(1, 1);
			this.graphics.position.y = 0;
			this.shadow.position.y = 0;
			this.drawDie(this.finalValue);
		}

		return this.isAnimating;
	}

	/**
	 * Sets the die value immediately without animation
	 */
	setValue(value: number): void {
		this.isAnimating = false;
		this.graphics.scale.set(1, 1);
		this.graphics.position.y = 0;
		this.shadow.position.y = 0;
		this.drawDie(value);
	}

	/**
	 * Gets current animation state
	 */
	getIsAnimating(): boolean {
		return this.isAnimating;
	}

	/**
	 * Cleans up resources
	 */
	destroy(): void {
		this.graphics.destroy();
		this.shadow.destroy();
		this.container.destroy({ children: true });
	}
}

/**
 * DiceAnimation - Manages a group of animated dice
 */
export class DiceAnimation {
	readonly container: Container;

	private dice: AnimatedDie[] = [];
	private type: DiceType;
	private ticker: Ticker | null = null;
	private hasActiveAnimations = false;
	private boundUpdateTick: () => void;
	private onComplete?: () => void;

	constructor(type: DiceType) {
		this.type = type;
		this.container = new Container({ label: `dice-animation-${type}` });
		this.boundUpdateTick = this.updateTick.bind(this);
	}

	/**
	 * Sets the ticker for animations
	 */
	setTicker(ticker: Ticker): void {
		if (this.ticker) {
			this.ticker.remove(this.boundUpdateTick);
		}
		this.ticker = ticker;
		if (this.hasActiveAnimations) {
			this.ticker.add(this.boundUpdateTick);
		}
	}

	/**
	 * Rolls the dice with animation
	 */
	roll(options: Omit<DiceAnimationOptions, 'type'>): void {
		const { finalValues, duration = DICE_ROLL_DURATION_MS, onComplete, onRollSound } = options;

		// Clear existing dice
		this.clearDice();

		this.onComplete = onComplete;

		// Create new dice
		const totalWidth =
			finalValues.length * DICE_CONFIG.dieSize + (finalValues.length - 1) * DICE_CONFIG.spacing;
		let xOffset = -totalWidth / 2 + DICE_CONFIG.dieSize / 2;

		for (const value of finalValues) {
			const die = new AnimatedDie(this.type);
			die.container.position.x = xOffset;
			this.container.addChild(die.container);
			this.dice.push(die);

			// Start animation with slight stagger
			const staggerDelay = this.dice.length * 30;
			setTimeout(() => {
				die.startAnimation(value, duration);
			}, staggerDelay);

			xOffset += DICE_CONFIG.dieSize + DICE_CONFIG.spacing;
		}

		// Trigger sound hook
		onRollSound?.();

		// Start ticker
		this.hasActiveAnimations = true;
		this.ticker?.add(this.boundUpdateTick);
	}

	/**
	 * Sets dice values without animation
	 */
	setValues(values: readonly number[]): void {
		this.clearDice();

		const totalWidth =
			values.length * DICE_CONFIG.dieSize + (values.length - 1) * DICE_CONFIG.spacing;
		let xOffset = -totalWidth / 2 + DICE_CONFIG.dieSize / 2;

		for (const value of values) {
			const die = new AnimatedDie(this.type);
			die.container.position.x = xOffset;
			die.setValue(value);
			this.container.addChild(die.container);
			this.dice.push(die);

			xOffset += DICE_CONFIG.dieSize + DICE_CONFIG.spacing;
		}
	}

	/**
	 * Clears all dice
	 */
	clearDice(): void {
		for (const die of this.dice) {
			die.destroy();
		}
		this.dice = [];
		this.hasActiveAnimations = false;
		this.ticker?.remove(this.boundUpdateTick);
	}

	/**
	 * Ticker update function
	 */
	private updateTick(): void {
		let stillAnimating = false;

		for (const die of this.dice) {
			if (die.update()) {
				stillAnimating = true;
			}
		}

		if (!stillAnimating && this.hasActiveAnimations) {
			this.hasActiveAnimations = false;
			this.ticker?.remove(this.boundUpdateTick);
			this.onComplete?.();
		}
	}

	/**
	 * Checks if any animation is in progress
	 */
	isAnimating(): boolean {
		return this.hasActiveAnimations;
	}

	/**
	 * Gets the width of the current dice group
	 */
	getWidth(): number {
		if (this.dice.length === 0) return 0;
		return (
			this.dice.length * DICE_CONFIG.dieSize + (this.dice.length - 1) * DICE_CONFIG.spacing
		);
	}

	/**
	 * Cleans up all resources
	 */
	destroy(): void {
		this.clearDice();
		this.container.destroy({ children: true });
	}
}

/**
 * Creates a standalone dice animation component
 */
export function createDiceAnimation(type: DiceType, ticker?: Ticker): DiceAnimation {
	const animation = new DiceAnimation(type);
	if (ticker) {
		animation.setTicker(ticker);
	}
	return animation;
}

/**
 * Exported dice size for layout calculations
 */
export const DICE_SIZE = DICE_CONFIG.dieSize;
export const DICE_SPACING = DICE_CONFIG.spacing;
