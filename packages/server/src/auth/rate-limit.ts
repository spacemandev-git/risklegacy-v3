/**
 * Rate Limiting
 * 
 * Simple in-memory rate limiter for authentication endpoints.
 * Prevents brute force attacks on login and registration.
 */

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  /** Maximum number of requests allowed in the window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Block duration in milliseconds when limit is exceeded */
  blockDurationMs: number;
}

/**
 * Rate limit entry for tracking requests
 */
interface RateLimitEntry {
  count: number;
  firstRequest: number;
  blockedUntil: number | null;
}

/**
 * Default rate limit configurations
 */
export const AUTH_RATE_LIMITS = {
  login: {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
    blockDurationMs: 30 * 60 * 1000, // 30 minutes block
  },
  register: {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000, // 1 hour
    blockDurationMs: 60 * 60 * 1000, // 1 hour block
  },
  refresh: {
    maxRequests: 10,
    windowMs: 60 * 1000, // 1 minute
    blockDurationMs: 5 * 60 * 1000, // 5 minutes block
  },
} as const;

/**
 * In-memory rate limit storage
 * Key format: "{type}:{identifier}" (e.g., "login:192.168.1.1")
 */
const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Clean up expired entries periodically
 */
const CLEANUP_INTERVAL_MS = 60 * 1000; // 1 minute

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    // Remove entries that are no longer blocked and window has expired
    const windowExpired = now - entry.firstRequest > Math.max(
      AUTH_RATE_LIMITS.login.windowMs,
      AUTH_RATE_LIMITS.register.windowMs,
      AUTH_RATE_LIMITS.refresh.windowMs
    );
    const notBlocked = entry.blockedUntil === null || now > entry.blockedUntil;
    
    if (windowExpired && notBlocked) {
      rateLimitStore.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);

/**
 * Check if a request is rate limited
 * 
 * @param type - The type of request (login, register, refresh)
 * @param identifier - Unique identifier (usually IP address)
 * @returns Object indicating if limited and when block expires
 */
export function checkRateLimit(
  type: keyof typeof AUTH_RATE_LIMITS,
  identifier: string
): { limited: boolean; retryAfter?: number; remaining?: number } {
  const config = AUTH_RATE_LIMITS[type];
  const key = `${type}:${identifier}`;
  const now = Date.now();

  let entry = rateLimitStore.get(key);

  // Check if currently blocked
  if (entry?.blockedUntil && now < entry.blockedUntil) {
    return {
      limited: true,
      retryAfter: Math.ceil((entry.blockedUntil - now) / 1000),
    };
  }

  // If no entry or window expired, create new entry
  if (!entry || now - entry.firstRequest > config.windowMs) {
    entry = {
      count: 0,
      firstRequest: now,
      blockedUntil: null,
    };
  }

  // Increment counter
  entry.count++;
  
  // Check if limit exceeded
  if (entry.count > config.maxRequests) {
    entry.blockedUntil = now + config.blockDurationMs;
    rateLimitStore.set(key, entry);
    
    return {
      limited: true,
      retryAfter: Math.ceil(config.blockDurationMs / 1000),
    };
  }

  // Update store
  rateLimitStore.set(key, entry);

  return {
    limited: false,
    remaining: config.maxRequests - entry.count,
  };
}

/**
 * Reset rate limit for an identifier (e.g., after successful login)
 */
export function resetRateLimit(type: keyof typeof AUTH_RATE_LIMITS, identifier: string): void {
  const key = `${type}:${identifier}`;
  rateLimitStore.delete(key);
}

/**
 * Get client IP address from request
 * Handles proxied requests (X-Forwarded-For header)
 */
export function getClientIP(req: Request): string {
  // Check for proxy headers
  const forwardedFor = req.headers.get('X-Forwarded-For');
  if (forwardedFor) {
    // Take the first IP in the chain (original client)
    const firstIP = forwardedFor.split(',')[0];
    return firstIP ? firstIP.trim() : 'unknown';
  }

  const realIP = req.headers.get('X-Real-IP');
  if (realIP) {
    return realIP;
  }

  // Fallback - this may not always work depending on the server setup
  // In production, you'd want to ensure proper proxy configuration
  return 'unknown';
}

/**
 * Rate limit middleware result
 */
export interface RateLimitResult {
  allowed: boolean;
  headers: Record<string, string>;
}

/**
 * Create rate limit headers for response
 */
export function createRateLimitHeaders(
  type: keyof typeof AUTH_RATE_LIMITS,
  result: { limited: boolean; retryAfter?: number; remaining?: number }
): Record<string, string> {
  const config = AUTH_RATE_LIMITS[type];
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': config.maxRequests.toString(),
  };

  if (result.limited) {
    headers['X-RateLimit-Remaining'] = '0';
    headers['Retry-After'] = result.retryAfter?.toString() || '60';
  } else {
    headers['X-RateLimit-Remaining'] = result.remaining?.toString() || '0';
  }

  return headers;
}

/**
 * Check rate limit and return middleware-style result
 */
export function rateLimitMiddleware(
  type: keyof typeof AUTH_RATE_LIMITS,
  req: Request
): RateLimitResult {
  const ip = getClientIP(req);
  const result = checkRateLimit(type, ip);

  return {
    allowed: !result.limited,
    headers: createRateLimitHeaders(type, result),
  };
}
