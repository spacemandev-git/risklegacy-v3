/**
 * RAG Query Interface
 *
 * High-level interface for querying game memories
 * and generating context for AI decisions.
 */

import type { PlayerId } from '@risklegacy/shared';
import { RAGDatabase, type GameMemory, type PlayerRelationship } from './database.js';
import { generateQuery } from './embeddings.js';

export interface QueryResult {
	memories: GameMemory[];
	summary: string;
	trustScore?: number;
}

export interface PlayerProfile {
	playerId: PlayerId;
	relationship: PlayerRelationship;
	recentActions: GameMemory[];
	behaviorPatterns: string[];
}

export class RAGQueryInterface {
	private db: RAGDatabase;
	private relationshipCache: Map<string, PlayerRelationship> = new Map();

	constructor(db: RAGDatabase) {
		this.db = db;
	}

	/**
	 * Query for context when planning an attack
	 */
	async queryForAttack(
		myPlayerId: PlayerId,
		targetPlayerId: PlayerId
	): Promise<QueryResult> {
		const query = generateQuery({
			situation: 'planning_attack',
			targetPlayerId
		});

		const memories = await this.db.queryMemories(query, {
			targetPlayerId,
			limit: 15
		});

		// Also get interactions between us
		const interactions = await this.db.getPlayerInteractions(
			myPlayerId,
			targetPlayerId,
			20
		);

		// Get betrayal history
		const betrayals = await this.db.getBetrayals(targetPlayerId, 10);

		const allMemories = [...new Set([...memories, ...interactions, ...betrayals])];

		// Calculate trust score based on history
		const trustScore = this.calculateTrustScore(myPlayerId, targetPlayerId, allMemories);

		// Generate summary
		const summary = this.summarizeForAttack(targetPlayerId, allMemories, trustScore);

		return { memories: allMemories, summary, trustScore };
	}

	/**
	 * Query for context when defending
	 */
	async queryForDefense(
		_myPlayerId: PlayerId,
		attackerId: PlayerId
	): Promise<QueryResult> {
		const query = generateQuery({
			situation: 'defending',
			targetPlayerId: attackerId
		});

		const memories = await this.db.queryMemories(query, {
			playerId: attackerId,
			limit: 15
		});

		const summary = this.summarizeForDefense(attackerId, memories);

		return { memories, summary };
	}

	/**
	 * Get a comprehensive profile of a player
	 */
	async getPlayerProfile(
		myPlayerId: PlayerId,
		targetPlayerId: PlayerId
	): Promise<PlayerProfile> {
		const interactions = await this.db.getPlayerInteractions(
			myPlayerId,
			targetPlayerId,
			30
		);

		const relationship = this.buildRelationship(
			myPlayerId,
			targetPlayerId,
			interactions
		);

		// Cache the relationship
		const cacheKey = `${myPlayerId}-${targetPlayerId}`;
		this.relationshipCache.set(cacheKey, relationship);

		// Analyze behavior patterns
		const behaviorPatterns = this.analyzeBehaviorPatterns(interactions);

		return {
			playerId: targetPlayerId,
			relationship,
			recentActions: interactions.slice(0, 10),
			behaviorPatterns
		};
	}

	/**
	 * Get all player profiles
	 */
	async getAllPlayerProfiles(
		myPlayerId: PlayerId,
		otherPlayerIds: PlayerId[]
	): Promise<Map<PlayerId, PlayerProfile>> {
		const profiles = new Map<PlayerId, PlayerProfile>();

		for (const playerId of otherPlayerIds) {
			const profile = await this.getPlayerProfile(myPlayerId, playerId);
			profiles.set(playerId, profile);
		}

		return profiles;
	}

	/**
	 * Ask a natural language question about game history
	 */
	async askQuestion(question: string): Promise<QueryResult> {
		const memories = await this.db.queryMemories(question, { limit: 20 });
		const summary = this.summarizeMemories(memories, question);

		return { memories, summary };
	}

	/**
	 * Calculate trust score based on history
	 */
	private calculateTrustScore(
		myPlayerId: PlayerId,
		targetPlayerId: PlayerId,
		memories: GameMemory[]
	): number {
		let score = 0; // Start neutral

		for (const memory of memories) {
			// Events where they targeted me
			if (memory.playerId === targetPlayerId && memory.targetPlayerId === myPlayerId) {
				switch (memory.sentiment) {
					case 'positive':
						score += 0.1;
						break;
					case 'negative':
						score -= 0.15; // Negative actions weight more
						break;
				}

				// Betrayals are very impactful
				if (memory.action.includes('betray')) {
					score -= 0.3;
				}
			}

			// Events where I targeted them (they might hold grudges)
			if (memory.playerId === myPlayerId && memory.targetPlayerId === targetPlayerId) {
				if (memory.sentiment === 'negative') {
					score -= 0.05; // They might want revenge
				}
			}
		}

		// Clamp to [-1, 1]
		return Math.max(-1, Math.min(1, score));
	}

	/**
	 * Build relationship object from memories
	 */
	private buildRelationship(
		myPlayerId: PlayerId,
		targetPlayerId: PlayerId,
		memories: GameMemory[]
	): PlayerRelationship {
		let betrayals = 0;
		let alliances = 0;

		for (const memory of memories) {
			if (memory.action.includes('betray')) {
				betrayals++;
			}
			if (memory.action.includes('alliance') || memory.action.includes('helped')) {
				alliances++;
			}
		}

		const trustScore = this.calculateTrustScore(myPlayerId, targetPlayerId, memories);

		return {
			playerId: myPlayerId,
			targetPlayerId,
			trustScore,
			interactions: memories.length,
			betrayals,
			alliances,
			lastInteraction: memories[0]?.timestamp || new Date()
		};
	}

	/**
	 * Analyze behavior patterns from memories
	 */
	private analyzeBehaviorPatterns(memories: GameMemory[]): string[] {
		const patterns: string[] = [];

		// Count action types
		const actionCounts = new Map<string, number>();
		for (const memory of memories) {
			const count = actionCounts.get(memory.action) || 0;
			actionCounts.set(memory.action, count + 1);
		}

		// Identify dominant patterns
		const totalActions = memories.length;
		if (totalActions > 5) {
			const attackCount = actionCounts.get('attacked') || 0;
			const captureCount = actionCounts.get('captured territory from') || 0;

			if ((attackCount + captureCount) / totalActions > 0.6) {
				patterns.push('Aggressive player - frequently attacks');
			}

			if ((actionCounts.get('formed alliance with') || 0) > 2) {
				patterns.push('Diplomatic player - forms alliances');
			}

			if ((actionCounts.get('betrayed alliance with') || 0) > 1) {
				patterns.push('Untrustworthy - has betrayed alliances');
			}
		}

		return patterns;
	}

	/**
	 * Summarize memories for attack planning
	 */
	private summarizeForAttack(
		targetPlayerId: PlayerId,
		memories: GameMemory[],
		trustScore: number
	): string {
		const parts: string[] = [];

		parts.push(`Analysis of ${targetPlayerId}:`);

		if (trustScore < -0.3) {
			parts.push('- LOW TRUST: This player has acted against you before');
		} else if (trustScore > 0.3) {
			parts.push('- HIGH TRUST: This player has been cooperative');
		} else {
			parts.push('- NEUTRAL: Limited history with this player');
		}

		const betrayals = memories.filter(m => m.action.includes('betray'));
		if (betrayals.length > 0) {
			parts.push(`- WARNING: ${betrayals.length} recorded betrayals`);
		}

		return parts.join('\n');
	}

	/**
	 * Summarize memories for defense
	 */
	private summarizeForDefense(
		attackerId: PlayerId,
		memories: GameMemory[]
	): string {
		const parts: string[] = [];

		parts.push(`Defender analysis against ${attackerId}:`);

		const attacks = memories.filter(m => m.action.includes('attack'));
		if (attacks.length > 3) {
			parts.push('- AGGRESSIVE: This player attacks frequently');
		}

		const retreats = memories.filter(m => m.action.includes('retreat'));
		if (retreats.length > 0) {
			parts.push('- May retreat if resistance is strong');
		}

		return parts.join('\n');
	}

	/**
	 * General memory summarization
	 */
	private summarizeMemories(memories: GameMemory[], _question: string): string {
		if (memories.length === 0) {
			return 'No relevant memories found.';
		}

		const parts = [`Found ${memories.length} relevant memories:`];

		// Group by sentiment
		const positive = memories.filter(m => m.sentiment === 'positive');
		const negative = memories.filter(m => m.sentiment === 'negative');

		if (positive.length > 0) {
			parts.push(`- ${positive.length} positive interactions`);
		}
		if (negative.length > 0) {
			parts.push(`- ${negative.length} negative interactions`);
		}

		// Most recent
		const recent = memories[0];
		if (recent) {
			parts.push(`Most recent: ${recent.playerId} ${recent.action} (${recent.timestamp.toLocaleDateString()})`);
		}

		return parts.join('\n');
	}
}
