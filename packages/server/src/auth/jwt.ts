/**
 * JWT Token Utilities
 * 
 * Handles JWT token generation and verification for authentication.
 * Uses HS256 algorithm with a secret key from environment variables.
 */

import type { TokenPayload } from '@risklegacy/shared';

// JWT configuration from environment
const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-change-in-production';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '7d';

/**
 * Parse duration string to milliseconds
 * Supports: s (seconds), m (minutes), h (hours), d (days)
 */
function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match || !match[1] || !match[2]) {
    // Default to 7 days if invalid
    return 7 * 24 * 60 * 60 * 1000;
  }
  
  const value = parseInt(match[1], 10);
  const unit = match[2];
  
  switch (unit) {
    case 's': return value * 1000;
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: return 7 * 24 * 60 * 60 * 1000;
  }
}

/**
 * Base64URL encode a string or buffer
 */
function base64UrlEncode(data: string | Uint8Array): string {
  const base64 = typeof data === 'string' 
    ? Buffer.from(data).toString('base64')
    : Buffer.from(data).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

/**
 * Base64URL decode a string
 */
function base64UrlDecode(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  return Buffer.from(base64 + padding, 'base64').toString('utf-8');
}

/**
 * Create HMAC-SHA256 signature
 */
async function createSignature(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(data)
  );
  
  return base64UrlEncode(new Uint8Array(signature));
}

/**
 * Verify HMAC-SHA256 signature
 */
async function verifySignature(data: string, signature: string, secret: string): Promise<boolean> {
  const expectedSignature = await createSignature(data, secret);
  return signature === expectedSignature;
}

/**
 * User data required for token generation
 */
export interface TokenUser {
  id: string;
  email: string;
  username: string;
}

/**
 * Generate a JWT token for a user
 * 
 * @param user - User data to encode in the token
 * @returns JWT token string and expiration timestamp
 */
export async function generateToken(user: TokenUser): Promise<{ token: string; expiresAt: number }> {
  const now = Math.floor(Date.now() / 1000);
  const expiryMs = parseDuration(JWT_EXPIRY);
  const exp = now + Math.floor(expiryMs / 1000);
  
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };
  
  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    username: user.username,
    iat: now,
    exp,
  };
  
  const headerEncoded = base64UrlEncode(JSON.stringify(header));
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload));
  const dataToSign = `${headerEncoded}.${payloadEncoded}`;
  
  const signature = await createSignature(dataToSign, JWT_SECRET);
  const token = `${dataToSign}.${signature}`;
  
  return {
    token,
    expiresAt: exp * 1000, // Return as milliseconds
  };
}

/**
 * Verify and decode a JWT token
 * 
 * @param token - The JWT token to verify
 * @returns The decoded token payload, or null if invalid
 */
export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    
    const headerEncoded = parts[0];
    const payloadEncoded = parts[1];
    const signature = parts[2];
    
    if (!headerEncoded || !payloadEncoded || !signature) {
      return null;
    }
    
    const dataToVerify = `${headerEncoded}.${payloadEncoded}`;
    
    // Verify signature
    const isValid = await verifySignature(dataToVerify, signature, JWT_SECRET);
    if (!isValid) {
      return null;
    }
    
    // Decode payload
    const payload = JSON.parse(base64UrlDecode(payloadEncoded)) as TokenPayload;
    
    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      return null;
    }
    
    return payload;
  } catch {
    return null;
  }
}

/**
 * Extract token from Authorization header
 * Supports "Bearer <token>" format
 * 
 * @param authHeader - The Authorization header value
 * @returns The token string, or null if not found
 */
export function extractBearerToken(authHeader: string | null | undefined): string | null {
  if (!authHeader) {
    return null;
  }
  
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match && match[1] ? match[1] : null;
}

/**
 * Generate a refresh token (longer-lived token for getting new access tokens)
 * 
 * @param userId - The user ID to encode
 * @returns Refresh token string and expiration timestamp
 */
export async function generateRefreshToken(userId: string): Promise<{ token: string; expiresAt: number }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 30 * 24 * 60 * 60; // 30 days
  
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };
  
  const payload = {
    userId,
    type: 'refresh',
    iat: now,
    exp,
  };
  
  const headerEncoded = base64UrlEncode(JSON.stringify(header));
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload));
  const dataToSign = `${headerEncoded}.${payloadEncoded}`;
  
  const signature = await createSignature(dataToSign, JWT_SECRET + '-refresh');
  const token = `${dataToSign}.${signature}`;
  
  return {
    token,
    expiresAt: exp * 1000,
  };
}

/**
 * Verify a refresh token
 * 
 * @param token - The refresh token to verify
 * @returns The user ID if valid, null otherwise
 */
export async function verifyRefreshToken(token: string): Promise<string | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    
    const headerEncoded = parts[0];
    const payloadEncoded = parts[1];
    const signature = parts[2];
    
    if (!headerEncoded || !payloadEncoded || !signature) {
      return null;
    }
    
    const dataToVerify = `${headerEncoded}.${payloadEncoded}`;
    
    // Verify signature with refresh secret
    const isValid = await verifySignature(dataToVerify, signature, JWT_SECRET + '-refresh');
    if (!isValid) {
      return null;
    }
    
    // Decode payload
    const payload = JSON.parse(base64UrlDecode(payloadEncoded));
    
    // Check it's a refresh token
    if (payload.type !== 'refresh') {
      return null;
    }
    
    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      return null;
    }
    
    return payload.userId as string;
  } catch {
    return null;
  }
}
