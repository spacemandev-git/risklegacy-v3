/**
 * AI Harness Module
 *
 * Re-exports all harness functionality.
 */

export {
	SimulationRunner,
	runSimulation,
	type SimulationConfig,
	type SimulationResult,
	type PlayerStats,
	type ActionLogEntry
} from './runner.js';

export {
	MetricsCollector,
	type PerformanceMetrics,
	type PersonalityPerformance,
	type MatchupAnalysis
} from './metrics.js';

export {
	ReplayRecorder,
	ReplayPlayer,
	analyzeReplay,
	type ReplayFrame,
	type TerritorySnapshot,
	type ReplayData
} from './replay.js';
