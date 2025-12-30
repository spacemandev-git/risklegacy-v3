/**
 * RAG Database Module
 *
 * Manages vector storage for game history and player interactions.
 * Uses ChromaDB for local vector storage.
 */

import { ChromaClient, Collection, IncludeEnum } from 'chromadb';

export interface GameMemory {
	id: string;
	gameId: string;
	turnNumber: number;
	playerId: string;
	targetPlayerId?: string;
	action: string;
	context: string;
	outcome: string;
	timestamp: Date;
	sentiment: 'positive' | 'negative' | 'neutral';
}

export interface PlayerRelationship {
	playerId: string;
	targetPlayerId: string;
	trustScore: number; // -1 to 1
	interactions: number;
	betrayals: number;
	alliances: number;
	lastInteraction: Date;
}

export interface RAGDatabaseConfig {
	collectionName?: string;
	persistPath?: string;
}

export class RAGDatabase {
	private client: ChromaClient;
	private collection: Collection | null = null;
	private collectionName: string;
	private initialized = false;

	constructor(config: RAGDatabaseConfig = {}) {
		this.collectionName = config.collectionName || 'risk_legacy_memories';
		this.client = new ChromaClient({
			path: config.persistPath || 'http://localhost:8000'
		});
	}

	/**
	 * Initialize the database connection
	 */
	async initialize(): Promise<void> {
		if (this.initialized) return;

		try {
			// Get or create the collection
			this.collection = await this.client.getOrCreateCollection({
				name: this.collectionName,
				metadata: {
					description: 'Risk Legacy game memories and player interactions'
				}
			});
			this.initialized = true;
		} catch (error) {
			console.error('Failed to initialize RAG database:', error);
			throw error;
		}
	}

	/**
	 * Store a game memory
	 */
	async storeMemory(memory: GameMemory): Promise<void> {
		if (!this.collection) throw new Error('Database not initialized');

		const document = this.memoryToDocument(memory);

		await this.collection.add({
			ids: [memory.id],
			documents: [document],
			metadatas: [{
				gameId: memory.gameId,
				turnNumber: memory.turnNumber,
				playerId: memory.playerId,
				targetPlayerId: memory.targetPlayerId || '',
				action: memory.action,
				outcome: memory.outcome,
				sentiment: memory.sentiment,
				timestamp: memory.timestamp.toISOString()
			}]
		});
	}

	/**
	 * Store multiple memories in batch
	 */
	async storeMemories(memories: GameMemory[]): Promise<void> {
		if (!this.collection) throw new Error('Database not initialized');
		if (memories.length === 0) return;

		await this.collection.add({
			ids: memories.map(m => m.id),
			documents: memories.map(m => this.memoryToDocument(m)),
			metadatas: memories.map(m => ({
				gameId: m.gameId,
				turnNumber: m.turnNumber,
				playerId: m.playerId,
				targetPlayerId: m.targetPlayerId || '',
				action: m.action,
				outcome: m.outcome,
				sentiment: m.sentiment,
				timestamp: m.timestamp.toISOString()
			}))
		});
	}

	/**
	 * Query memories by semantic similarity
	 */
	async queryMemories(
		query: string,
		options: {
			limit?: number;
			playerId?: string;
			targetPlayerId?: string;
			sentiment?: 'positive' | 'negative' | 'neutral';
		} = {}
	): Promise<GameMemory[]> {
		if (!this.collection) throw new Error('Database not initialized');

		const whereClause: Record<string, string> = {};
		if (options.playerId) whereClause.playerId = options.playerId;
		if (options.targetPlayerId) whereClause.targetPlayerId = options.targetPlayerId;
		if (options.sentiment) whereClause.sentiment = options.sentiment;

		const queryParams: {
			queryTexts: string[];
			nResults: number;
			include: typeof IncludeEnum[keyof typeof IncludeEnum][];
			where?: Record<string, string>;
		} = {
			queryTexts: [query],
			nResults: options.limit || 10,
			include: [IncludeEnum.Documents, IncludeEnum.Metadatas]
		};

		if (Object.keys(whereClause).length > 0) {
			queryParams.where = whereClause;
		}

		const results = await this.collection.query(queryParams);

		if (!results.metadatas || !results.metadatas[0]) {
			return [];
		}

		const memories: GameMemory[] = [];
		for (let i = 0; i < results.metadatas[0].length; i++) {
			const meta = results.metadatas[0][i];
			const id = results.ids[0]?.[i];
			if (!id || !meta) continue;

			const memory: GameMemory = {
				id,
				gameId: meta.gameId as string,
				turnNumber: meta.turnNumber as number,
				playerId: meta.playerId as string,
				action: meta.action as string,
				context: results.documents?.[0]?.[i] || '',
				outcome: meta.outcome as string,
				sentiment: meta.sentiment as 'positive' | 'negative' | 'neutral',
				timestamp: new Date(meta.timestamp as string)
			};
			const targetId = meta.targetPlayerId as string;
			if (targetId) {
				memory.targetPlayerId = targetId;
			}
			memories.push(memory);
		}

		return memories;
	}

	/**
	 * Get all interactions with a specific player
	 */
	async getPlayerInteractions(
		myPlayerId: string,
		targetPlayerId: string,
		limit: number = 50
	): Promise<GameMemory[]> {
		if (!this.collection) throw new Error('Database not initialized');

		const results = await this.collection.query({
			queryTexts: [`Interactions between ${myPlayerId} and ${targetPlayerId}`],
			nResults: limit,
			where: {
				$or: [
					{ playerId: myPlayerId, targetPlayerId: targetPlayerId },
					{ playerId: targetPlayerId, targetPlayerId: myPlayerId }
				]
			} as Record<string, unknown>,
			include: [IncludeEnum.Documents, IncludeEnum.Metadatas]
		});

		if (!results.metadatas || !results.metadatas[0]) {
			return [];
		}

		const memories: GameMemory[] = [];
		for (let i = 0; i < results.metadatas[0].length; i++) {
			const meta = results.metadatas[0][i];
			const id = results.ids[0]?.[i];
			if (!id || !meta) continue;

			const memory: GameMemory = {
				id,
				gameId: meta.gameId as string,
				turnNumber: meta.turnNumber as number,
				playerId: meta.playerId as string,
				action: meta.action as string,
				context: results.documents?.[0]?.[i] || '',
				outcome: meta.outcome as string,
				sentiment: meta.sentiment as 'positive' | 'negative' | 'neutral',
				timestamp: new Date(meta.timestamp as string)
			};
			const targetId = meta.targetPlayerId as string;
			if (targetId) {
				memory.targetPlayerId = targetId;
			}
			memories.push(memory);
		}

		return memories;
	}

	/**
	 * Get betrayals by a player
	 */
	async getBetrayals(targetPlayerId: string, limit: number = 20): Promise<GameMemory[]> {
		return this.queryMemories(
			`${targetPlayerId} betrayed broke alliance attacked unexpectedly`,
			{ targetPlayerId, sentiment: 'negative', limit }
		);
	}

	/**
	 * Get alliance history
	 */
	async getAlliances(playerId: string, limit: number = 20): Promise<GameMemory[]> {
		return this.queryMemories(
			`${playerId} allied helped defended cooperative`,
			{ playerId, sentiment: 'positive', limit }
		);
	}

	/**
	 * Delete all memories for a game
	 */
	async deleteGameMemories(gameId: string): Promise<void> {
		if (!this.collection) throw new Error('Database not initialized');

		await this.collection.delete({
			where: { gameId }
		});
	}

	/**
	 * Get collection statistics
	 */
	async getStats(): Promise<{ count: number }> {
		if (!this.collection) throw new Error('Database not initialized');

		const count = await this.collection.count();
		return { count };
	}

	/**
	 * Convert memory to searchable document
	 */
	private memoryToDocument(memory: GameMemory): string {
		return [
			`Player ${memory.playerId} ${memory.action}`,
			memory.targetPlayerId ? `against ${memory.targetPlayerId}` : '',
			`Context: ${memory.context}`,
			`Outcome: ${memory.outcome}`,
			`Sentiment: ${memory.sentiment}`
		].filter(Boolean).join('. ');
	}
}
