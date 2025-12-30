/**
 * Game Replay System
 *
 * Records and replays game sessions for analysis.
 */

import type { ActionLogEntry } from './runner.js';
import type { ObservedGameState } from '../observer.js';
import type { TerritoryId, PlayerId } from '@risklegacy/shared';

export interface ReplayFrame {
	frameNumber: number;
	turn: number;
	phase: string;
	currentPlayer: PlayerId | null;
	territories: TerritorySnapshot[];
	action?: ActionLogEntry | undefined;
	timestamp: number;
}

export interface TerritorySnapshot {
	id: TerritoryId;
	owner: PlayerId | null;
	troops: number;
}

export interface ReplayData {
	gameId: string;
	startTime: number;
	endTime: number;
	frames: ReplayFrame[];
	winnerId: string | null;
	playerInfo: {
		playerId: string;
		username: string;
		personality: string;
		color: string;
	}[];
}

export class ReplayRecorder {
	private gameId: string;
	private frames: ReplayFrame[] = [];
	private startTime: number;
	private playerInfo: ReplayData['playerInfo'] = [];
	private frameCounter = 0;

	constructor(gameId: string) {
		this.gameId = gameId;
		this.startTime = Date.now();
	}

	/**
	 * Add player info
	 */
	addPlayer(info: ReplayData['playerInfo'][0]): void {
		this.playerInfo.push(info);
	}

	/**
	 * Record a game state frame
	 */
	recordFrame(
		state: ObservedGameState,
		action?: ActionLogEntry
	): void {
		const territories: TerritorySnapshot[] = [];

		for (const [id, territory] of state.territories) {
			territories.push({
				id,
				owner: territory.owner,
				troops: territory.troops
			});
		}

		this.frames.push({
			frameNumber: this.frameCounter++,
			turn: state.turnNumber,
			phase: state.turnPhase,
			currentPlayer: state.currentPlayerId,
			territories,
			action,
			timestamp: Date.now()
		});
	}

	/**
	 * Finalize and get replay data
	 */
	finalize(winnerId: string | null): ReplayData {
		return {
			gameId: this.gameId,
			startTime: this.startTime,
			endTime: Date.now(),
			frames: this.frames,
			winnerId,
			playerInfo: this.playerInfo
		};
	}

	/**
	 * Export to JSON
	 */
	exportJSON(): string {
		return JSON.stringify(this.finalize(null), null, 2);
	}
}

export class ReplayPlayer {
	private replay: ReplayData;
	private currentFrame = 0;
	private playbackSpeed = 1;
	private isPlaying = false;
	private onFrame?: (frame: ReplayFrame) => void;

	constructor(replay: ReplayData) {
		this.replay = replay;
	}

	/**
	 * Load replay from JSON
	 */
	static fromJSON(json: string): ReplayPlayer {
		const data = JSON.parse(json) as ReplayData;
		return new ReplayPlayer(data);
	}

	/**
	 * Set frame callback
	 */
	setFrameCallback(callback: (frame: ReplayFrame) => void): void {
		this.onFrame = callback;
	}

	/**
	 * Start playback
	 */
	play(): void {
		this.isPlaying = true;
		this.playLoop();
	}

	/**
	 * Pause playback
	 */
	pause(): void {
		this.isPlaying = false;
	}

	/**
	 * Stop and reset
	 */
	stop(): void {
		this.isPlaying = false;
		this.currentFrame = 0;
	}

	/**
	 * Go to specific frame
	 */
	goToFrame(frameNumber: number): void {
		this.currentFrame = Math.max(0, Math.min(frameNumber, this.replay.frames.length - 1));
		this.emitCurrentFrame();
	}

	/**
	 * Go to specific turn
	 */
	goToTurn(turn: number): void {
		const frameIndex = this.replay.frames.findIndex(f => f.turn === turn);
		if (frameIndex >= 0) {
			this.currentFrame = frameIndex;
			this.emitCurrentFrame();
		}
	}

	/**
	 * Step forward one frame
	 */
	stepForward(): void {
		if (this.currentFrame < this.replay.frames.length - 1) {
			this.currentFrame++;
			this.emitCurrentFrame();
		}
	}

	/**
	 * Step backward one frame
	 */
	stepBackward(): void {
		if (this.currentFrame > 0) {
			this.currentFrame--;
			this.emitCurrentFrame();
		}
	}

	/**
	 * Set playback speed
	 */
	setSpeed(speed: number): void {
		this.playbackSpeed = Math.max(0.1, Math.min(10, speed));
	}

	/**
	 * Get current frame
	 */
	getCurrentFrame(): ReplayFrame | undefined {
		return this.replay.frames[this.currentFrame];
	}

	/**
	 * Get replay info
	 */
	getInfo(): {
		gameId: string;
		duration: number;
		totalFrames: number;
		totalTurns: number;
		winnerId: string | null;
		players: ReplayData['playerInfo'];
	} {
		const lastFrame = this.replay.frames[this.replay.frames.length - 1];
		return {
			gameId: this.replay.gameId,
			duration: this.replay.endTime - this.replay.startTime,
			totalFrames: this.replay.frames.length,
			totalTurns: lastFrame?.turn || 0,
			winnerId: this.replay.winnerId,
			players: this.replay.playerInfo
		};
	}

	/**
	 * Get all frames for a specific turn
	 */
	getFramesForTurn(turn: number): ReplayFrame[] {
		return this.replay.frames.filter(f => f.turn === turn);
	}

	/**
	 * Get all actions by a player
	 */
	getPlayerActions(playerId: string): ActionLogEntry[] {
		return this.replay.frames
			.filter(f => f.action && f.action.playerId === playerId)
			.map(f => f.action!);
	}

	/**
	 * Main playback loop
	 */
	private async playLoop(): Promise<void> {
		while (this.isPlaying && this.currentFrame < this.replay.frames.length) {
			this.emitCurrentFrame();

			// Calculate delay based on playback speed
			const currentFrame = this.replay.frames[this.currentFrame];
			const nextFrame = this.replay.frames[this.currentFrame + 1];

			if (currentFrame && nextFrame) {
				const realDelay = nextFrame.timestamp - currentFrame.timestamp;
				const adjustedDelay = realDelay / this.playbackSpeed;
				await this.sleep(Math.min(adjustedDelay, 2000)); // Cap at 2 seconds
			}

			this.currentFrame++;
		}

		this.isPlaying = false;
	}

	/**
	 * Emit current frame to callback
	 */
	private emitCurrentFrame(): void {
		const frame = this.replay.frames[this.currentFrame];
		if (frame && this.onFrame) {
			this.onFrame(frame);
		}
	}

	/**
	 * Sleep helper
	 */
	private sleep(ms: number): Promise<void> {
		return new Promise(resolve => setTimeout(resolve, ms));
	}
}

/**
 * Analyze a replay for insights
 */
export function analyzeReplay(replay: ReplayData): {
	turnDurations: { turn: number; duration: number }[];
	actionCounts: { playerId: string; count: number }[];
	territoryControlOverTime: { turn: number; control: Map<string, number> }[];
	pivotalMoments: { turn: number; description: string }[];
} {
	const turnDurations: { turn: number; duration: number }[] = [];
	const actionCounts = new Map<string, number>();
	const territoryControlOverTime: { turn: number; control: Map<string, number> }[] = [];
	const pivotalMoments: { turn: number; description: string }[] = [];

	let lastTurnStart = replay.startTime;
	let lastTurn = 0;

	for (const frame of replay.frames) {
		// Track turn durations
		if (frame.turn !== lastTurn) {
			if (lastTurn > 0) {
				turnDurations.push({
					turn: lastTurn,
					duration: frame.timestamp - lastTurnStart
				});
			}
			lastTurnStart = frame.timestamp;
			lastTurn = frame.turn;

			// Calculate territory control
			const control = new Map<string, number>();
			for (const t of frame.territories) {
				if (t.owner) {
					control.set(t.owner, (control.get(t.owner) || 0) + 1);
				}
			}
			territoryControlOverTime.push({ turn: frame.turn, control });
		}

		// Count actions
		if (frame.action) {
			const playerId = frame.action.playerId;
			actionCounts.set(playerId, (actionCounts.get(playerId) || 0) + 1);

			// Detect pivotal moments
			if (frame.action.action.type === 'attack') {
				// Could add logic to detect major territory swings
			}
		}
	}

	return {
		turnDurations,
		actionCounts: [...actionCounts.entries()].map(([playerId, count]) => ({ playerId, count })),
		territoryControlOverTime,
		pivotalMoments
	};
}
