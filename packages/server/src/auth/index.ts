/**
 * Authentication Module
 * 
 * Exports all authentication-related utilities and services.
 */

// Password utilities
export { hashPassword, verifyPassword, validatePasswordStrength } from './password.js';

// JWT utilities
export {
  generateToken,
  verifyToken,
  extractBearerToken,
  generateRefreshToken,
  verifyRefreshToken,
  type TokenUser,
} from './jwt.js';

// Auth service
export {
  register,
  login,
  refresh,
  verify,
  getUserById,
  updateUserStats,
  createRefreshToken,
  type AuthResult,
  type AuthErrorCode,
} from './service.js';

// Middleware
export {
  authenticateWebSocket,
  authenticatePendingConnection,
  createPendingAuthData,
  isAuthenticated,
  requireAuth,
  getUserFromRequest,
  hasAuthTimedOut,
  AUTH_TIMEOUT_MS,
  type AuthenticatedWSData,
  type UnauthenticatedWSData,
  type WSData,
} from './middleware.js';

// Rate limiting
export {
  checkRateLimit,
  resetRateLimit,
  getClientIP,
  rateLimitMiddleware,
  createRateLimitHeaders,
  AUTH_RATE_LIMITS,
  type RateLimitConfig,
  type RateLimitResult,
} from './rate-limit.js';
