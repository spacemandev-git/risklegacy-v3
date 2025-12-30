/**
 * AI Personality System
 *
 * Defines different AI personalities that influence decision-making.
 * Personalities can be aggressive, defensive, diplomatic, or vengeful.
 */

import type { PlayerId } from '@risklegacy/shared';
import type { PlayerRelationship } from '../rag/database.js';

export type PersonalityType = 
	| 'aggressive'
	| 'defensive'
	| 'diplomatic'
	| 'vengeful'
	| 'opportunistic'
	| 'balanced';

export interface PersonalityTraits {
	// How likely to attack (0-1)
	aggression: number;
	
	// How much to prioritize defense (0-1)
	defensiveness: number;
	
	// How likely to form/honor alliances (0-1)
	diplomacy: number;
	
	// How much to weight past grievances (0-1)
	vengefulness: number;
	
	// How much to take calculated risks (0-1)
	riskTolerance: number;
	
	// How much to prioritize long-term strategy (0-1)
	strategicFocus: number;
}

export interface PersonalityModifiers {
	attackThresholdModifier: number;
	defenseThresholdModifier: number;
	trustModifier: number;
	riskModifier: number;
}

const PERSONALITY_PRESETS: Record<PersonalityType, PersonalityTraits> = {
	aggressive: {
		aggression: 0.9,
		defensiveness: 0.3,
		diplomacy: 0.2,
		vengefulness: 0.6,
		riskTolerance: 0.8,
		strategicFocus: 0.4
	},
	defensive: {
		aggression: 0.3,
		defensiveness: 0.9,
		diplomacy: 0.5,
		vengefulness: 0.4,
		riskTolerance: 0.2,
		strategicFocus: 0.7
	},
	diplomatic: {
		aggression: 0.4,
		defensiveness: 0.5,
		diplomacy: 0.9,
		vengefulness: 0.3,
		riskTolerance: 0.4,
		strategicFocus: 0.6
	},
	vengeful: {
		aggression: 0.7,
		defensiveness: 0.5,
		diplomacy: 0.3,
		vengefulness: 0.95,
		riskTolerance: 0.7,
		strategicFocus: 0.3
	},
	opportunistic: {
		aggression: 0.6,
		defensiveness: 0.4,
		diplomacy: 0.5,
		vengefulness: 0.4,
		riskTolerance: 0.7,
		strategicFocus: 0.5
	},
	balanced: {
		aggression: 0.5,
		defensiveness: 0.5,
		diplomacy: 0.5,
		vengefulness: 0.5,
		riskTolerance: 0.5,
		strategicFocus: 0.5
	}
};

export class Personality {
	readonly type: PersonalityType;
	readonly traits: PersonalityTraits;
	
	// Emotional state that can modify behavior
	private currentMood: 'neutral' | 'angry' | 'cautious' | 'confident' = 'neutral';
	private grudges: Map<PlayerId, number> = new Map();

	constructor(type: PersonalityType = 'balanced', customTraits?: Partial<PersonalityTraits>) {
		this.type = type;
		this.traits = {
			...PERSONALITY_PRESETS[type],
			...customTraits
		};
	}

	/**
	 * Get decision modifiers based on personality and current state
	 */
	getModifiers(): PersonalityModifiers {
		const moodMultiplier = this.getMoodMultiplier();

		return {
			attackThresholdModifier: (this.traits.aggression - 0.5) * moodMultiplier,
			defenseThresholdModifier: (this.traits.defensiveness - 0.5) * moodMultiplier,
			trustModifier: (this.traits.diplomacy - 0.5) * moodMultiplier,
			riskModifier: (this.traits.riskTolerance - 0.5) * moodMultiplier
		};
	}

	/**
	 * Get mood-based multiplier
	 */
	private getMoodMultiplier(): number {
		switch (this.currentMood) {
			case 'angry': return 1.3;
			case 'cautious': return 0.7;
			case 'confident': return 1.2;
			default: return 1.0;
		}
	}

	/**
	 * Record a grievance against a player
	 */
	recordGrievance(playerId: PlayerId, severity: number = 1): void {
		const current = this.grudges.get(playerId) || 0;
		const newLevel = Math.min(1, current + severity * this.traits.vengefulness);
		this.grudges.set(playerId, newLevel);

		// High vengefulness + significant grievance = angry mood
		if (this.traits.vengefulness > 0.7 && severity > 0.5) {
			this.currentMood = 'angry';
		}
	}

	/**
	 * Record a positive interaction
	 */
	recordPositiveInteraction(playerId: PlayerId, significance: number = 0.5): void {
		const current = this.grudges.get(playerId) || 0;
		const newLevel = Math.max(0, current - significance);
		this.grudges.set(playerId, newLevel);
	}

	/**
	 * Get grudge level against a player
	 */
	getGrudgeLevel(playerId: PlayerId): number {
		return this.grudges.get(playerId) || 0;
	}

	/**
	 * Update mood based on game state
	 */
	updateMood(context: {
		isWinning: boolean;
		justLostTerritory: boolean;
		wasAttacked: boolean;
		attackerPlayerId?: PlayerId;
	}): void {
		if (context.wasAttacked) {
			if (context.attackerPlayerId) {
				this.recordGrievance(context.attackerPlayerId, 0.3);
			}
			if (this.traits.aggression > 0.6) {
				this.currentMood = 'angry';
			} else {
				this.currentMood = 'cautious';
			}
		} else if (context.isWinning && this.traits.riskTolerance > 0.5) {
			this.currentMood = 'confident';
		} else if (context.justLostTerritory && this.traits.defensiveness > 0.6) {
			this.currentMood = 'cautious';
		} else {
			// Gradually return to neutral
			this.currentMood = 'neutral';
		}
	}

	/**
	 * Decide whether to attack a specific player
	 */
	shouldAttackPlayer(
		targetPlayerId: PlayerId,
		baseConfidence: number,
		relationship?: PlayerRelationship
	): { shouldAttack: boolean; priority: number; reason: string } {
		const modifiers = this.getModifiers();
		const grudge = this.getGrudgeLevel(targetPlayerId);

		// Start with base confidence
		let adjustedConfidence = baseConfidence + modifiers.attackThresholdModifier;

		// Apply grudge bonus for vengeful personalities
		if (grudge > 0 && this.traits.vengefulness > 0.5) {
			adjustedConfidence += grudge * this.traits.vengefulness * 0.3;
		}

		// Apply trust penalty if we had positive relations
		if (relationship && relationship.trustScore > 0.3 && this.traits.diplomacy > 0.5) {
			adjustedConfidence -= relationship.trustScore * this.traits.diplomacy * 0.2;
		}

		// Apply relationship history
		if (relationship && relationship.betrayals > 0) {
			adjustedConfidence += relationship.betrayals * 0.1 * this.traits.vengefulness;
		}

		const shouldAttack = adjustedConfidence > 0.5;
		const priority = adjustedConfidence;

		let reason: string;
		if (grudge > 0.5 && this.traits.vengefulness > 0.6) {
			reason = 'Seeking revenge for past wrongs';
		} else if (relationship && relationship.betrayals > 0) {
			reason = 'Cannot trust this player after betrayal';
		} else if (relationship && relationship.trustScore > 0.5) {
			reason = shouldAttack ? 'Strategic necessity despite good relations' : 'Prefer not to attack friendly player';
		} else {
			reason = shouldAttack ? 'Strategic opportunity' : 'Not a priority target';
		}

		return { shouldAttack, priority, reason };
	}

	/**
	 * Decide how many troops to commit to defense
	 */
	calculateDefenseAllocation(
		totalTroops: number,
		threatLevel: number
	): number {
		const baseDefense = totalTroops * this.traits.defensiveness * 0.5;
		const threatAdjustment = threatLevel * this.traits.defensiveness * 0.3;

		// Mood adjustments
		let moodAdjustment = 0;
		if (this.currentMood === 'cautious') {
			moodAdjustment = totalTroops * 0.1;
		} else if (this.currentMood === 'confident') {
			moodAdjustment = -totalTroops * 0.05;
		}

		return Math.round(baseDefense + threatAdjustment + moodAdjustment);
	}

	/**
	 * Evaluate risk tolerance for a specific action
	 */
	evaluateRisk(
		successProbability: number,
		potentialReward: number,
		potentialLoss: number
	): boolean {
		const expectedValue = (successProbability * potentialReward) - ((1 - successProbability) * potentialLoss);

		// Risk-averse personalities need higher expected value
		const threshold = (0.5 - this.traits.riskTolerance) * 0.5;

		// Mood affects risk tolerance
		let moodAdjustment = 0;
		if (this.currentMood === 'confident') {
			moodAdjustment = -0.1; // More willing to take risks
		} else if (this.currentMood === 'cautious') {
			moodAdjustment = 0.1; // Less willing
		}

		return expectedValue > threshold + moodAdjustment;
	}

	/**
	 * Get personality description for logging/debugging
	 */
	describe(): string {
		const parts: string[] = [`${this.type} personality`];

		if (this.traits.aggression > 0.7) parts.push('highly aggressive');
		if (this.traits.defensiveness > 0.7) parts.push('very defensive');
		if (this.traits.diplomacy > 0.7) parts.push('diplomatic');
		if (this.traits.vengefulness > 0.7) parts.push('holds grudges');

		parts.push(`current mood: ${this.currentMood}`);

		const activeGrudges = [...this.grudges.entries()].filter(([_, v]) => v > 0.3);
		if (activeGrudges.length > 0) {
			parts.push(`grudges against: ${activeGrudges.map(([p]) => p).join(', ')}`);
		}

		return parts.join(', ');
	}

	/**
	 * Serialize personality state
	 */
	toJSON(): Record<string, unknown> {
		return {
			type: this.type,
			traits: this.traits,
			mood: this.currentMood,
			grudges: Object.fromEntries(this.grudges)
		};
	}

	/**
	 * Restore personality state
	 */
	static fromJSON(data: Record<string, unknown>): Personality {
		const personality = new Personality(data.type as PersonalityType, data.traits as PersonalityTraits);
		personality.currentMood = data.mood as 'neutral' | 'angry' | 'cautious' | 'confident';

		const grudges = data.grudges as Record<string, number>;
		for (const [playerId, level] of Object.entries(grudges)) {
			personality.grudges.set(playerId, level);
		}

		return personality;
	}
}

/**
 * Create a random personality with some variation
 */
export function createRandomPersonality(): Personality {
	const types: PersonalityType[] = ['aggressive', 'defensive', 'diplomatic', 'vengeful', 'opportunistic', 'balanced'];
	const randomType = types[Math.floor(Math.random() * types.length)] || 'balanced';

	// Add some randomization to traits
	const variation = 0.15;
	const customTraits: Partial<PersonalityTraits> = {};
	const presetTraits = PERSONALITY_PRESETS[randomType];

	for (const key of Object.keys(presetTraits) as (keyof PersonalityTraits)[]) {
		const base = presetTraits[key];
		const randomized = base + (Math.random() - 0.5) * variation * 2;
		customTraits[key] = Math.min(1, Math.max(0, randomized));
	}

	return new Personality(randomType, customTraits);
}
