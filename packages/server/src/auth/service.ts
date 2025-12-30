/**
 * Authentication Service
 * 
 * Handles user registration, login, token refresh, and verification.
 * Integrates with the database via Prisma and uses JWT for tokens.
 */

import type { User, AuthResponse, LoginRequest, RegisterRequest } from '@risklegacy/shared';
import { prisma } from '../db/client.js';
import { hashPassword, verifyPassword, validatePasswordStrength } from './password.js';
import { generateToken, generateRefreshToken, verifyToken, verifyRefreshToken, type TokenUser } from './jwt.js';

/**
 * Auth service result types
 */
export type AuthResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string; code: AuthErrorCode };

export type AuthErrorCode = 
  | 'INVALID_CREDENTIALS'
  | 'USER_NOT_FOUND'
  | 'EMAIL_EXISTS'
  | 'USERNAME_EXISTS'
  | 'INVALID_TOKEN'
  | 'TOKEN_EXPIRED'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR';

/**
 * Validate email format
 */
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate username format
 * - 3-20 characters
 * - Alphanumeric and underscores only
 */
function validateUsername(username: string): { valid: boolean; error?: string } {
  if (username.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters long' };
  }
  if (username.length > 20) {
    return { valid: false, error: 'Username must be at most 20 characters long' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return { valid: false, error: 'Username can only contain letters, numbers, and underscores' };
  }
  return { valid: true };
}

/**
 * Convert Prisma user to shared User type
 */
function toUser(dbUser: {
  id: string;
  email: string;
  username: string;
  createdAt: Date;
  gamesPlayed: number;
  gamesWon: number;
  totalTroopsDeployed: number;
  totalTerritoriesConquered: number;
  totalPlayersEliminated: number;
}): User {
  return {
    id: dbUser.id,
    email: dbUser.email,
    username: dbUser.username,
    createdAt: dbUser.createdAt,
    stats: {
      gamesPlayed: dbUser.gamesPlayed,
      gamesWon: dbUser.gamesWon,
      totalTroopsDeployed: dbUser.totalTroopsDeployed,
      totalTerritoriesConquered: dbUser.totalTerritoriesConquered,
      totalPlayersEliminated: dbUser.totalPlayersEliminated,
    },
  };
}

/**
 * Register a new user
 */
export async function register(request: RegisterRequest): Promise<AuthResult<AuthResponse>> {
  try {
    // Validate email
    if (!validateEmail(request.email)) {
      return {
        success: false,
        error: 'Invalid email format',
        code: 'VALIDATION_ERROR',
      };
    }

    // Validate username
    const usernameValidation = validateUsername(request.username);
    if (!usernameValidation.valid) {
      return {
        success: false,
        error: usernameValidation.error!,
        code: 'VALIDATION_ERROR',
      };
    }

    // Validate password
    const passwordValidation = validatePasswordStrength(request.password);
    if (!passwordValidation.valid) {
      return {
        success: false,
        error: passwordValidation.error!,
        code: 'VALIDATION_ERROR',
      };
    }

    // Check if email exists
    const existingEmail = await prisma.user.findUnique({
      where: { email: request.email.toLowerCase() },
    });
    if (existingEmail) {
      return {
        success: false,
        error: 'Email already registered',
        code: 'EMAIL_EXISTS',
      };
    }

    // Check if username exists
    const existingUsername = await prisma.user.findUnique({
      where: { username: request.username },
    });
    if (existingUsername) {
      return {
        success: false,
        error: 'Username already taken',
        code: 'USERNAME_EXISTS',
      };
    }

    // Hash password
    const passwordHash = await hashPassword(request.password);

    // Create user
    const dbUser = await prisma.user.create({
      data: {
        email: request.email.toLowerCase(),
        username: request.username,
        passwordHash,
      },
    });

    // Generate tokens
    const tokenUser: TokenUser = {
      id: dbUser.id,
      email: dbUser.email,
      username: dbUser.username,
    };
    const { token, expiresAt } = await generateToken(tokenUser);

    return {
      success: true,
      data: {
        token,
        expiresAt,
        user: toUser(dbUser),
      },
    };
  } catch (error) {
    console.error('Registration error:', error);
    return {
      success: false,
      error: 'An error occurred during registration',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Login a user with email and password
 */
export async function login(request: LoginRequest): Promise<AuthResult<AuthResponse>> {
  try {
    // Find user by email
    const dbUser = await prisma.user.findUnique({
      where: { email: request.email.toLowerCase() },
    });

    if (!dbUser) {
      return {
        success: false,
        error: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS',
      };
    }

    // Verify password
    const isValid = await verifyPassword(request.password, dbUser.passwordHash);
    if (!isValid) {
      return {
        success: false,
        error: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS',
      };
    }

    // Generate tokens
    const tokenUser: TokenUser = {
      id: dbUser.id,
      email: dbUser.email,
      username: dbUser.username,
    };
    const { token, expiresAt } = await generateToken(tokenUser);

    return {
      success: true,
      data: {
        token,
        expiresAt,
        user: toUser(dbUser),
      },
    };
  } catch (error) {
    console.error('Login error:', error);
    return {
      success: false,
      error: 'An error occurred during login',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Refresh an access token using a refresh token
 */
export async function refresh(refreshToken: string): Promise<AuthResult<AuthResponse>> {
  try {
    // Verify refresh token
    const userId = await verifyRefreshToken(refreshToken);
    if (!userId) {
      return {
        success: false,
        error: 'Invalid or expired refresh token',
        code: 'INVALID_TOKEN',
      };
    }

    // Get user
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!dbUser) {
      return {
        success: false,
        error: 'User not found',
        code: 'USER_NOT_FOUND',
      };
    }

    // Generate new tokens
    const tokenUser: TokenUser = {
      id: dbUser.id,
      email: dbUser.email,
      username: dbUser.username,
    };
    const { token, expiresAt } = await generateToken(tokenUser);

    return {
      success: true,
      data: {
        token,
        expiresAt,
        user: toUser(dbUser),
      },
    };
  } catch (error) {
    console.error('Token refresh error:', error);
    return {
      success: false,
      error: 'An error occurred during token refresh',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Verify a token and return the user
 */
export async function verify(token: string): Promise<AuthResult<User>> {
  try {
    // Verify token
    const payload = await verifyToken(token);
    if (!payload) {
      return {
        success: false,
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN',
      };
    }

    // Get user
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!dbUser) {
      return {
        success: false,
        error: 'User not found',
        code: 'USER_NOT_FOUND',
      };
    }

    return {
      success: true,
      data: toUser(dbUser),
    };
  } catch (error) {
    console.error('Token verification error:', error);
    return {
      success: false,
      error: 'An error occurred during token verification',
      code: 'INTERNAL_ERROR',
    };
  }
}

/**
 * Get a user by ID
 */
export async function getUserById(userId: string): Promise<User | null> {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!dbUser) {
    return null;
  }

  return toUser(dbUser);
}

/**
 * Update user statistics after a game
 */
export async function updateUserStats(
  userId: string,
  stats: {
    gamesPlayed?: number;
    gamesWon?: number;
    troopsDeployed?: number;
    territoriesConquered?: number;
    playersEliminated?: number;
  }
): Promise<void> {
  // Build update data object, only including fields that have values
  const updateData: Record<string, { increment: number }> = {};
  
  if (stats.gamesPlayed !== undefined) {
    updateData.gamesPlayed = { increment: stats.gamesPlayed };
  }
  if (stats.gamesWon !== undefined) {
    updateData.gamesWon = { increment: stats.gamesWon };
  }
  if (stats.troopsDeployed !== undefined) {
    updateData.totalTroopsDeployed = { increment: stats.troopsDeployed };
  }
  if (stats.territoriesConquered !== undefined) {
    updateData.totalTerritoriesConquered = { increment: stats.territoriesConquered };
  }
  if (stats.playersEliminated !== undefined) {
    updateData.totalPlayersEliminated = { increment: stats.playersEliminated };
  }

  if (Object.keys(updateData).length > 0) {
    await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
  }
}

/**
 * Generate a refresh token for a user (typically after login)
 */
export async function createRefreshToken(userId: string): Promise<{ token: string; expiresAt: number }> {
  return generateRefreshToken(userId);
}
