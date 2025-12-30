/**
 * Lobby Service
 * 
 * Handles lobby creation, management, and game start logic.
 * Integrates with the database and WebSocket room system.
 */

import type {
  LobbyState,
  LobbySettings,
  LobbyPlayer,
  ChatMessage,
  LobbySummary,
} from '@risklegacy/shared';
import { prisma } from '../db/client.js';
import {
  createLobby as createRoomLobby,
  joinRoom,
  leaveRoom,
  broadcastToRoom,
  isLobbyHost,
} from '../ws/rooms.js';
import { connectionManager } from '../ws/connection-manager.js';
import { createServerMessage } from '@risklegacy/shared';
import type { ServerWebSocket } from 'bun';
import type { WSData } from '../auth/middleware.js';

// =============================================================================
// Types
// =============================================================================

export type LobbyResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: LobbyErrorCode };

export type LobbyErrorCode =
  | 'NOT_FOUND'
  | 'ALREADY_IN_LOBBY'
  | 'LOBBY_FULL'
  | 'NOT_IN_LOBBY'
  | 'NOT_HOST'
  | 'CAMPAIGN_NOT_FOUND'
  | 'INVALID_SETTINGS'
  | 'GAME_ALREADY_STARTED'
  | 'NOT_ENOUGH_PLAYERS'
  | 'NOT_ALL_READY'
  | 'WRONG_PASSWORD'
  | 'INTERNAL_ERROR';

// =============================================================================
// Default Settings
// =============================================================================

const DEFAULT_LOBBY_SETTINGS: LobbySettings = {
  maxPlayers: 4,
  allowSpectators: true,
  maxSpectators: 10,
  turnTimeLimit: 300,
  boardVersion: 'original',
  isPrivate: false,
};

// =============================================================================
// Mutable Internal State Type
// =============================================================================

/**
 * Internal mutable version of LobbyPlayer for cache
 */
interface MutableLobbyPlayer {
  id: string;
  username: string;
  isHost: boolean;
  isReady: boolean;
  isSpectator: boolean;
  joinedAt: Date;
}

/**
 * Internal mutable version of LobbyState for cache
 */
interface MutableLobbyState {
  id: string;
  hostId: string;
  campaignId: string;
  campaignName: string;
  settings: LobbySettings;
  players: MutableLobbyPlayer[];
  spectators: MutableLobbyPlayer[];
  recentChat: ChatMessage[];
  status: 'waiting' | 'starting' | 'in_game';
  gameId: string | undefined;
  createdAt: Date;
}

/**
 * Convert mutable state to readonly LobbyState
 */
function toReadonlyState(state: MutableLobbyState): LobbyState {
  return {
    ...state,
    players: state.players.map(p => ({ ...p })),
    spectators: state.spectators.map(p => ({ ...p })),
    recentChat: [...state.recentChat],
  } as LobbyState;
}

// =============================================================================
// Lobby State Cache
// =============================================================================

// In-memory cache of active lobby states for fast access
const lobbyCache = new Map<string, {
  dbId: string;
  state: MutableLobbyState;
  readyPlayers: Set<string>;
  lastActivity: number;
}>();

// =============================================================================
// Lobby Service Functions
// =============================================================================

/**
 * Create a new lobby
 */
export async function createLobby(
  hostId: string,
  hostUsername: string,
  campaignId: string,
  settings: Partial<LobbySettings> = {},
  password?: string
): Promise<LobbyResult<LobbyState>> {
  try {
    // Verify campaign exists
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return {
        success: false,
        error: 'Campaign not found',
        code: 'CAMPAIGN_NOT_FOUND',
      };
    }

    // Merge settings with defaults
    let finalSettings: LobbySettings = {
      ...DEFAULT_LOBBY_SETTINGS,
      ...settings,
      boardVersion: campaign.boardVersion as 'original' | 'advanced',
    };

    // Validate settings
    if (finalSettings.maxPlayers < 3 || finalSettings.maxPlayers > 5) {
      return {
        success: false,
        error: 'Max players must be between 3 and 5',
        code: 'INVALID_SETTINGS',
      };
    }

    // Hash password if provided
    let passwordHash: string | null = null;
    if (password) {
      passwordHash = await Bun.password.hash(password);
      finalSettings = { ...finalSettings, isPrivate: true };
    }

    // Create lobby in database
    const dbLobby = await prisma.lobby.create({
      data: {
        hostId,
        campaignId,
        status: 'WAITING',
        settings: finalSettings as any,
        passwordHash,
      },
      include: {
        campaign: true,
        host: {
          select: { id: true, username: true },
        },
      },
    });

    // Create room in WebSocket system
    createRoomLobby(dbLobby.id, hostId, campaignId);

    // Build lobby state
    const lobbyState: MutableLobbyState = {
      id: dbLobby.id,
      hostId,
      campaignId,
      campaignName: campaign.name,
      settings: finalSettings,
      players: [{
        id: hostId,
        username: hostUsername,
        isHost: true,
        isReady: false,
        isSpectator: false,
        joinedAt: new Date(),
      }],
      spectators: [],
      recentChat: [],
      status: 'waiting',
      gameId: undefined,
      createdAt: dbLobby.createdAt,
    };

    // Cache lobby state
    lobbyCache.set(dbLobby.id, {
      dbId: dbLobby.id,
      state: lobbyState,
      readyPlayers: new Set(),
      lastActivity: Date.now(),
    });

    // Add host to database lobby players
    await prisma.lobbyPlayer.create({
      data: {
        lobbyId: dbLobby.id,
        userId: hostId,
        isReady: false,
        isSpectator: false,
      },
    });

    return { success: true, data: toReadonlyState(lobbyState) };
  } catch (error) {
    console.error('Error creating lobby:', error);
    return {
      success: false,
      error: 'Failed to create lobby',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Join an existing lobby
 */
export async function joinLobby(
  lobbyId: string,
  userId: string,
  username: string,
  ws: ServerWebSocket<WSData>,
  asSpectator: boolean = false,
  password?: string
): Promise<LobbyResult<LobbyState>> {
  try {
    // Get lobby from database
    const dbLobby = await prisma.lobby.findUnique({
      where: { id: lobbyId },
      include: {
        campaign: true,
        players: {
          include: {
            user: { select: { id: true, username: true } },
          },
        },
      },
    });

    if (!dbLobby) {
      return {
        success: false,
        error: 'Lobby not found',
        code: 'NOT_FOUND',
      };
    }

    if (dbLobby.status !== 'WAITING') {
      return {
        success: false,
        error: 'Game has already started',
        code: 'GAME_ALREADY_STARTED',
      };
    }

    // Check if already in lobby
    const existingPlayer = dbLobby.players.find(p => p.userId === userId);
    if (existingPlayer) {
      // Rejoin - just update the room membership
      joinRoom(ws, lobbyId, 'lobby', existingPlayer.isSpectator);
      const state = await getLobbyState(lobbyId);
      if (state) {
        return { success: true, data: state };
      }
      return {
        success: false,
        error: 'Failed to rejoin lobby',
        code: 'INTERNAL_ERROR',
      };
    }

    // Check password if required
    if (dbLobby.passwordHash && !asSpectator) {
      if (!password) {
        return {
          success: false,
          error: 'Password required',
          code: 'WRONG_PASSWORD',
        };
      }
      const validPassword = await Bun.password.verify(password, dbLobby.passwordHash);
      if (!validPassword) {
        return {
          success: false,
          error: 'Incorrect password',
          code: 'WRONG_PASSWORD',
        };
      }
    }

    const settings = dbLobby.settings as unknown as LobbySettings;
    const currentPlayers = dbLobby.players.filter(p => !p.isSpectator);
    const currentSpectators = dbLobby.players.filter(p => p.isSpectator);

    // Check capacity
    if (!asSpectator && currentPlayers.length >= settings.maxPlayers) {
      return {
        success: false,
        error: 'Lobby is full',
        code: 'LOBBY_FULL',
      };
    }

    if (asSpectator) {
      if (!settings.allowSpectators) {
        return {
          success: false,
          error: 'Spectators not allowed',
          code: 'INVALID_SETTINGS',
        };
      }
      if (currentSpectators.length >= settings.maxSpectators) {
        return {
          success: false,
          error: 'Too many spectators',
          code: 'LOBBY_FULL',
        };
      }
    }

    // Add player to database
    await prisma.lobbyPlayer.create({
      data: {
        lobbyId,
        userId,
        isReady: false,
        isSpectator: asSpectator,
      },
    });

    // Join WebSocket room
    joinRoom(ws, lobbyId, 'lobby', asSpectator);

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      const newPlayer: MutableLobbyPlayer = {
        id: userId,
        username,
        isHost: false,
        isReady: false,
        isSpectator: asSpectator,
        joinedAt: new Date(),
      };

      if (asSpectator) {
        cached.state.spectators.push(newPlayer);
      } else {
        cached.state.players.push(newPlayer);
      }
      cached.lastActivity = Date.now();
    }

    // Broadcast player joined
    broadcastToRoom(lobbyId, createServerMessage('PLAYER_JOINED_LOBBY', {
      playerId: userId,
      username,
      isSpectator: asSpectator,
    }), ws);

    // Get updated state
    const state = await getLobbyState(lobbyId);
    if (!state) {
      return {
        success: false,
        error: 'Failed to get lobby state',
        code: 'INTERNAL_ERROR',
      };
    }

    return { success: true, data: state };
  } catch (error) {
    console.error('Error joining lobby:', error);
    return {
      success: false,
      error: 'Failed to join lobby',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Leave a lobby
 */
export async function leaveLobby(
  lobbyId: string,
  userId: string,
  username: string,
  ws: ServerWebSocket<WSData>,
  reason: 'left' | 'kicked' | 'disconnected' = 'left'
): Promise<LobbyResult<void>> {
  try {
    const dbLobby = await prisma.lobby.findUnique({
      where: { id: lobbyId },
    });

    if (!dbLobby) {
      return {
        success: false,
        error: 'Lobby not found',
        code: 'NOT_FOUND',
      };
    }

    // Remove from database
    await prisma.lobbyPlayer.deleteMany({
      where: {
        lobbyId,
        userId,
      },
    });

    // Leave WebSocket room
    leaveRoom(ws);

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      cached.state.players = cached.state.players.filter((p: MutableLobbyPlayer) => p.id !== userId);
      cached.state.spectators = cached.state.spectators.filter((p: MutableLobbyPlayer) => p.id !== userId);
      cached.readyPlayers.delete(userId);
      cached.lastActivity = Date.now();
    }

    // Broadcast player left
    broadcastToRoom(lobbyId, createServerMessage('PLAYER_LEFT_LOBBY', {
      playerId: userId,
      username,
      reason,
    }));

    // Check if host left
    if (dbLobby.hostId === userId) {
      // Transfer host or close lobby
      const remainingPlayers = await prisma.lobbyPlayer.findMany({
        where: { lobbyId, isSpectator: false },
        include: { user: true },
        orderBy: { joinedAt: 'asc' },
      });

      if (remainingPlayers.length > 0) {
        // Transfer host to first player
        const newHost = remainingPlayers[0]!;
        await prisma.lobby.update({
          where: { id: lobbyId },
          data: { hostId: newHost.userId },
        });

        if (cached) {
          cached.state.hostId = newHost.userId;
          const hostPlayer = cached.state.players.find((p: MutableLobbyPlayer) => p.id === newHost.userId);
          if (hostPlayer) {
            hostPlayer.isHost = true;
          }
        }

        // Broadcast updated lobby state
        const state = await getLobbyState(lobbyId);
        if (state) {
          broadcastToRoom(lobbyId, createServerMessage('LOBBY_UPDATED', { lobby: state }));
        }
      } else {
        // No players left, close lobby
        await closeLobby(lobbyId);
      }
    }

    return { success: true, data: undefined };
  } catch (error) {
    console.error('Error leaving lobby:', error);
    return {
      success: false,
      error: 'Failed to leave lobby',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Set player ready state
 */
export async function setReady(
  lobbyId: string,
  userId: string,
  ready: boolean
): Promise<LobbyResult<void>> {
  try {
    // Update database
    await prisma.lobbyPlayer.updateMany({
      where: { lobbyId, userId },
      data: { isReady: ready },
    });

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      const player = cached.state.players.find((p: MutableLobbyPlayer) => p.id === userId);
      if (player) {
        player.isReady = ready;
      }

      if (ready) {
        cached.readyPlayers.add(userId);
      } else {
        cached.readyPlayers.delete(userId);
      }
      cached.lastActivity = Date.now();
    }

    // Broadcast ready change
    broadcastToRoom(lobbyId, createServerMessage('PLAYER_READY_CHANGED', {
      playerId: userId,
      ready,
    }));

    return { success: true, data: undefined };
  } catch (error) {
    console.error('Error setting ready:', error);
    return {
      success: false,
      error: 'Failed to update ready state',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Send a chat message
 */
export async function sendChatMessage(
  lobbyId: string,
  userId: string,
  username: string,
  message: string
): Promise<LobbyResult<ChatMessage>> {
  try {
    // Create chat message in database
    const dbMessage = await prisma.chatMessage.create({
      data: {
        lobbyId,
        userId,
        message: message.slice(0, 500), // Limit message length
        isSystem: false,
      },
    });

    const chatMessage: ChatMessage = {
      id: dbMessage.id,
      playerId: userId,
      username,
      message: dbMessage.message,
      timestamp: dbMessage.timestamp,
      isSystem: false,
    };

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      if (cached.state.recentChat.length >= 50) {
        cached.state.recentChat.shift();
      }
      cached.state.recentChat.push(chatMessage);
      cached.lastActivity = Date.now();
    }

    // Broadcast chat message
    broadcastToRoom(lobbyId, createServerMessage('CHAT_RECEIVED', {
      message: chatMessage,
    }));

    return { success: true, data: chatMessage };
  } catch (error) {
    console.error('Error sending chat:', error);
    return {
      success: false,
      error: 'Failed to send message',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Send a system message to lobby chat
 */
export async function sendSystemMessage(
  lobbyId: string,
  message: string
): Promise<void> {
  try {
    const dbMessage = await prisma.chatMessage.create({
      data: {
        lobbyId,
        message,
        isSystem: true,
      },
    });

    const chatMessage: ChatMessage = {
      id: dbMessage.id,
      playerId: '',
      username: 'System',
      message,
      timestamp: dbMessage.timestamp,
      isSystem: true,
    };

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      if (cached.state.recentChat.length >= 50) {
        cached.state.recentChat.shift();
      }
      cached.state.recentChat.push(chatMessage);
    }

    // Broadcast
    broadcastToRoom(lobbyId, createServerMessage('CHAT_RECEIVED', {
      message: chatMessage,
    }));
  } catch (error) {
    console.error('Error sending system message:', error);
  }
}

/**
 * Update lobby settings (host only)
 */
export async function updateSettings(
  lobbyId: string,
  userId: string,
  settings: Partial<LobbySettings>
): Promise<LobbyResult<LobbyState>> {
  try {
    const dbLobby = await prisma.lobby.findUnique({
      where: { id: lobbyId },
    });

    if (!dbLobby) {
      return {
        success: false,
        error: 'Lobby not found',
        code: 'NOT_FOUND',
      };
    }

    if (dbLobby.hostId !== userId) {
      return {
        success: false,
        error: 'Only the host can update settings',
        code: 'NOT_HOST',
      };
    }

    const currentSettings = dbLobby.settings as unknown as LobbySettings;
    const newSettings = { ...currentSettings, ...settings };

    // Validate
    if (newSettings.maxPlayers < 3 || newSettings.maxPlayers > 5) {
      return {
        success: false,
        error: 'Max players must be between 3 and 5',
        code: 'INVALID_SETTINGS',
      };
    }

    // Update database
    await prisma.lobby.update({
      where: { id: lobbyId },
      data: { settings: newSettings as any },
    });

    // Update cache
    const cached = lobbyCache.get(lobbyId);
    if (cached) {
      cached.state.settings = newSettings as LobbySettings;
      cached.lastActivity = Date.now();
    }

    // Get updated state and broadcast
    const state = await getLobbyState(lobbyId);
    if (state) {
      broadcastToRoom(lobbyId, createServerMessage('LOBBY_UPDATED', { lobby: state }));
      return { success: true, data: state };
    }

    return {
      success: false,
      error: 'Failed to get updated state',
      code: 'INTERNAL_ERROR',
    };
  } catch (error) {
    console.error('Error updating settings:', error);
    return {
      success: false,
      error: 'Failed to update settings',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Kick a player (host only)
 */
export async function kickPlayer(
  lobbyId: string,
  hostId: string,
  targetUserId: string,
  targetUsername: string
): Promise<LobbyResult<void>> {
  try {
    if (!isLobbyHost(lobbyId, hostId)) {
      return {
        success: false,
        error: 'Only the host can kick players',
        code: 'NOT_HOST',
      };
    }

    if (hostId === targetUserId) {
      return {
        success: false,
        error: 'Cannot kick yourself',
        code: 'INVALID_SETTINGS',
      };
    }

    // Get target's connections and close them from the lobby
    const targetConnections = connectionManager.getConnectionsByUser(targetUserId);
    for (const ws of targetConnections) {
      const entry = connectionManager.getConnection(ws);
      if (entry?.roomId === lobbyId) {
        await leaveLobby(lobbyId, targetUserId, targetUsername, ws, 'kicked');
        connectionManager.sendError(ws, 'KICKED', 'You have been kicked from the lobby');
      }
    }

    return { success: true, data: undefined };
  } catch (error) {
    console.error('Error kicking player:', error);
    return {
      success: false,
      error: 'Failed to kick player',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Start the game (host only)
 */
export async function startGame(
  lobbyId: string,
  hostId: string
): Promise<LobbyResult<{ gameId: string }>> {
  try {
    const dbLobby = await prisma.lobby.findUnique({
      where: { id: lobbyId },
      include: {
        players: {
          where: { isSpectator: false },
        },
        campaign: true,
      },
    });

    if (!dbLobby) {
      return {
        success: false,
        error: 'Lobby not found',
        code: 'NOT_FOUND',
      };
    }

    if (dbLobby.hostId !== hostId) {
      return {
        success: false,
        error: 'Only the host can start the game',
        code: 'NOT_HOST',
      };
    }

    if (dbLobby.status !== 'WAITING') {
      return {
        success: false,
        error: 'Game has already started',
        code: 'GAME_ALREADY_STARTED',
      };
    }

    // Check minimum players
    if (dbLobby.players.length < 3) {
      return {
        success: false,
        error: 'Need at least 3 players to start',
        code: 'NOT_ENOUGH_PLAYERS',
      };
    }

    // Check all players ready (except host)
    const nonHostPlayers = dbLobby.players.filter(p => p.userId !== hostId);
    const allReady = nonHostPlayers.every(p => p.isReady);

    if (!allReady) {
      return {
        success: false,
        error: 'Not all players are ready',
        code: 'NOT_ALL_READY',
      };
    }

    // Update lobby status
    await prisma.lobby.update({
      where: { id: lobbyId },
      data: { status: 'STARTING' },
    });

    // Create game
    const game = await prisma.game.create({
      data: {
        campaignId: dbLobby.campaignId,
        status: 'SETUP',
        gameNumber: dbLobby.campaign.gamesPlayed + 1,
        currentState: {},
        initialState: {},
      },
    });

    // Link game to lobby
    await prisma.lobby.update({
      where: { id: lobbyId },
      data: {
        gameId: game.id,
        status: 'IN_GAME',
      },
    });

    // Update cache
    const lobbyStateCache = lobbyCache.get(lobbyId);
    if (lobbyStateCache) {
      lobbyStateCache.state.status = 'starting';
      lobbyStateCache.state.gameId = game.id;
    }

    // Broadcast game starting
    broadcastToRoom(lobbyId, createServerMessage('GAME_STARTING', {
      gameId: game.id,
      countdown: 5,
    }));

    // Send system message
    await sendSystemMessage(lobbyId, 'Game is starting...');

    return { success: true, data: { gameId: game.id } };
  } catch (error) {
    console.error('Error starting game:', error);
    return {
      success: false,
      error: 'Failed to start game',
      code: 'INTERNAL_ERROR',
    };
  }
}

// =============================================================================
// Lobby Query Functions
// =============================================================================

/**
 * Get lobby state
 */
export async function getLobbyState(lobbyId: string): Promise<LobbyState | null> {
  // Check cache first
  const cached = lobbyCache.get(lobbyId);
  if (cached) {
    return toReadonlyState(cached.state);
  }

  // Load from database
  const dbLobby = await prisma.lobby.findUnique({
    where: { id: lobbyId },
    include: {
      campaign: true,
      host: { select: { id: true, username: true } },
      players: {
        include: {
          user: { select: { id: true, username: true } },
        },
        orderBy: { joinedAt: 'asc' },
      },
      chat: {
        orderBy: { timestamp: 'desc' },
        take: 50,
        include: {
          user: { select: { id: true, username: true } },
        },
      },
    },
  });

  if (!dbLobby) {
    return null;
  }

  const settings = dbLobby.settings as unknown as LobbySettings;

  const players: LobbyPlayer[] = dbLobby.players
    .filter(p => !p.isSpectator)
    .map(p => ({
      id: p.userId,
      username: p.user.username,
      isHost: p.userId === dbLobby.hostId,
      isReady: p.isReady,
      isSpectator: false,
      joinedAt: p.joinedAt,
    }));

  const spectators: LobbyPlayer[] = dbLobby.players
    .filter(p => p.isSpectator)
    .map(p => ({
      id: p.userId,
      username: p.user.username,
      isHost: false,
      isReady: false,
      isSpectator: true,
      joinedAt: p.joinedAt,
    }));

  const recentChat: ChatMessage[] = dbLobby.chat.reverse().map(c => ({
    id: c.id,
    playerId: c.userId || '',
    username: c.user?.username || 'System',
    message: c.message,
    timestamp: c.timestamp,
    isSystem: c.isSystem,
  }));

  const mutableState: MutableLobbyState = {
    id: dbLobby.id,
    hostId: dbLobby.hostId,
    campaignId: dbLobby.campaignId,
    campaignName: dbLobby.campaign.name,
    settings,
    players: players as MutableLobbyPlayer[],
    spectators: spectators as MutableLobbyPlayer[],
    recentChat,
    status: dbLobby.status.toLowerCase() as 'waiting' | 'starting' | 'in_game',
    gameId: dbLobby.gameId || undefined,
    createdAt: dbLobby.createdAt,
  };

  // Cache it
  lobbyCache.set(lobbyId, {
    dbId: dbLobby.id,
    state: mutableState,
    readyPlayers: new Set(players.filter(p => p.isReady).map(p => p.id)),
    lastActivity: Date.now(),
  });

  return toReadonlyState(mutableState);
}

/**
 * List open lobbies
 */
export async function listLobbies(campaignId?: string): Promise<LobbySummary[]> {
  const where: any = {
    status: 'WAITING',
  };

  if (campaignId) {
    where.campaignId = campaignId;
  }

  const lobbies = await prisma.lobby.findMany({
    where,
    include: {
      campaign: true,
      host: { select: { username: true } },
      players: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const result: LobbySummary[] = [];
  
  for (const lobby of lobbies) {
    const settings = lobby.settings as unknown as LobbySettings;
    const playerCount = lobby.players.filter(p => !p.isSpectator).length;
    const spectatorCount = lobby.players.filter(p => p.isSpectator).length;

    // Don't show private lobbies in public list
    if (settings.isPrivate) {
      continue;
    }

    result.push({
      id: lobby.id,
      hostUsername: lobby.host.username,
      campaignName: lobby.campaign.name,
      playerCount,
      maxPlayers: settings.maxPlayers,
      spectatorCount,
      status: lobby.status.toLowerCase() as 'waiting' | 'starting' | 'in_game',
    });
  }
  
  return result;
}

/**
 * Close a lobby
 */
export async function closeLobby(lobbyId: string): Promise<void> {
  try {
    // Remove all players from database
    await prisma.lobbyPlayer.deleteMany({
      where: { lobbyId },
    });

    // Delete chat messages
    await prisma.chatMessage.deleteMany({
      where: { lobbyId },
    });

    // Update lobby status
    await prisma.lobby.update({
      where: { id: lobbyId },
      data: { status: 'CLOSED' },
    });

    // Clear cache
    lobbyCache.delete(lobbyId);

    // Close all connections in the room
    const connections = connectionManager.getRoomConnections(lobbyId);
    for (const ws of connections) {
      connectionManager.sendError(ws, 'LOBBY_CLOSED', 'The lobby has been closed');
      leaveRoom(ws);
    }
  } catch (error) {
    console.error('Error closing lobby:', error);
  }
}

/**
 * Clean up stale lobbies
 */
export async function cleanupStaleLobbies(maxAgeMs: number = 24 * 60 * 60 * 1000): Promise<number> {
  const cutoff = new Date(Date.now() - maxAgeMs);

  const staleLobbies = await prisma.lobby.findMany({
    where: {
      status: 'WAITING',
      updatedAt: { lt: cutoff },
    },
  });

  for (const lobby of staleLobbies) {
    await closeLobby(lobby.id);
  }

  return staleLobbies.length;
}
