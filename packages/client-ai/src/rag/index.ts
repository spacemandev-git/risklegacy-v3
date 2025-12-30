/**
 * RAG Module
 *
 * Re-exports all RAG-related functionality.
 */

export { RAGDatabase, type GameMemory, type PlayerRelationship, type RAGDatabaseConfig } from './database.js';
export {
	createMemoryFromEvent,
	createMemoriesFromAction,
	analyzeStateForEvents,
	generateQuery,
	type GameEventType
} from './embeddings.js';
export { RAGQueryInterface, type QueryResult, type PlayerProfile } from './query.js';
