/**
 * Authentication Module Tests
 * 
 * Tests for password hashing, JWT tokens, and auth service.
 */

import { describe, test, expect, beforeAll } from 'bun:test';
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
} from '../src/auth/password.js';
import {
  generateToken,
  verifyToken,
  extractBearerToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../src/auth/jwt.js';
import {
  checkRateLimit,
  resetRateLimit,
} from '../src/auth/rate-limit.js';
import {
  register,
  login,
  verify,
} from '../src/auth/service.js';
import { prisma } from '../src/db/client.js';

// =============================================================================
// Password Hashing Tests
// =============================================================================

describe('Password Hashing', () => {
  test('hashes password with Argon2id', async () => {
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    
    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.startsWith('$argon2id$')).toBe(true);
  });

  test('verifies correct password', async () => {
    const password = 'correctPassword123';
    const hash = await hashPassword(password);
    
    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  test('rejects incorrect password', async () => {
    const password = 'correctPassword123';
    const hash = await hashPassword(password);
    
    const isValid = await verifyPassword('wrongPassword', hash);
    expect(isValid).toBe(false);
  });

  test('rejects invalid hash format', async () => {
    const isValid = await verifyPassword('password', 'invalid-hash');
    expect(isValid).toBe(false);
  });
});

describe('Password Validation', () => {
  test('rejects short passwords', () => {
    const result = validatePasswordStrength('short');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('8 characters');
  });

  test('rejects passwords without letters', () => {
    const result = validatePasswordStrength('12345678');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('letter');
  });

  test('rejects passwords without numbers', () => {
    const result = validatePasswordStrength('password');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('number');
  });

  test('accepts valid passwords', () => {
    const result = validatePasswordStrength('password123');
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });
});

// =============================================================================
// JWT Token Tests
// =============================================================================

describe('JWT Token Generation', () => {
  test('generates valid token', async () => {
    const user = {
      id: 'test-user-id',
      email: 'test@example.com',
      username: 'testuser',
    };

    const { token, expiresAt } = await generateToken(user);

    expect(token).toBeDefined();
    expect(token.split('.').length).toBe(3); // Header.Payload.Signature
    expect(expiresAt).toBeGreaterThan(Date.now());
  });

  test('verifies valid token', async () => {
    const user = {
      id: 'test-user-id',
      email: 'test@example.com',
      username: 'testuser',
    };

    const { token } = await generateToken(user);
    const payload = await verifyToken(token);

    expect(payload).not.toBeNull();
    expect(payload?.userId).toBe(user.id);
    expect(payload?.email).toBe(user.email);
    expect(payload?.username).toBe(user.username);
  });

  test('rejects invalid token', async () => {
    const payload = await verifyToken('invalid.token.here');
    expect(payload).toBeNull();
  });

  test('rejects tampered token', async () => {
    const user = {
      id: 'test-user-id',
      email: 'test@example.com',
      username: 'testuser',
    };

    const { token } = await generateToken(user);
    const tamperedToken = token.slice(0, -5) + 'xxxxx';

    const payload = await verifyToken(tamperedToken);
    expect(payload).toBeNull();
  });
});

describe('JWT Bearer Token Extraction', () => {
  test('extracts token from Bearer header', () => {
    const token = extractBearerToken('Bearer eyJhbGc...');
    expect(token).toBe('eyJhbGc...');
  });

  test('handles case-insensitive Bearer', () => {
    const token = extractBearerToken('bearer eyJhbGc...');
    expect(token).toBe('eyJhbGc...');
  });

  test('returns null for missing header', () => {
    const token = extractBearerToken(null);
    expect(token).toBeNull();
  });

  test('returns null for invalid format', () => {
    const token = extractBearerToken('Token eyJhbGc...');
    expect(token).toBeNull();
  });
});

describe('Refresh Tokens', () => {
  test('generates and verifies refresh token', async () => {
    const userId = 'test-user-id';
    
    const { token, expiresAt } = await generateRefreshToken(userId);
    expect(token).toBeDefined();
    expect(expiresAt).toBeGreaterThan(Date.now());

    const verifiedUserId = await verifyRefreshToken(token);
    expect(verifiedUserId).toBe(userId);
  });

  test('rejects invalid refresh token', async () => {
    const userId = await verifyRefreshToken('invalid.token.here');
    expect(userId).toBeNull();
  });
});

// =============================================================================
// Rate Limiting Tests
// =============================================================================

describe('Rate Limiting', () => {
  const testIdentifier = 'test-rate-limit-ip';

  beforeAll(() => {
    resetRateLimit('login', testIdentifier);
  });

  test('allows requests under limit', () => {
    resetRateLimit('login', testIdentifier + '-under');
    
    const result = checkRateLimit('login', testIdentifier + '-under');
    expect(result.limited).toBe(false);
    expect(result.remaining).toBeDefined();
  });

  test('blocks after exceeding limit', () => {
    const id = testIdentifier + '-exceed';
    resetRateLimit('login', id);

    // Make requests up to the limit + 1
    for (let i = 0; i < 6; i++) {
      checkRateLimit('login', id);
    }

    const result = checkRateLimit('login', id);
    expect(result.limited).toBe(true);
    expect(result.retryAfter).toBeDefined();
  });

  test('reset clears rate limit', () => {
    const id = testIdentifier + '-reset';
    
    // Exceed limit
    for (let i = 0; i < 10; i++) {
      checkRateLimit('login', id);
    }

    // Reset
    resetRateLimit('login', id);

    // Should be allowed again
    const result = checkRateLimit('login', id);
    expect(result.limited).toBe(false);
  });
});

// =============================================================================
// Auth Service Integration Tests
// =============================================================================

describe('Auth Service', () => {
  const testEmail = 'authtest@example.com';
  const testUsername = 'AuthTestUser';
  const testPassword = 'testPassword123';

  beforeAll(async () => {
    // Clean up any existing test user
    await prisma.user.deleteMany({
      where: {
        OR: [
          { email: testEmail },
          { username: testUsername },
        ],
      },
    });
  });

  test('registers new user', async () => {
    const result = await register({
      email: testEmail,
      username: testUsername,
      password: testPassword,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.user.email).toBe(testEmail);
      expect(result.data.user.username).toBe(testUsername);
      expect(result.data.token).toBeDefined();
    }
  });

  test('rejects duplicate email', async () => {
    const result = await register({
      email: testEmail,
      username: 'DifferentUser',
      password: testPassword,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('EMAIL_EXISTS');
    }
  });

  test('rejects duplicate username', async () => {
    const result = await register({
      email: 'different@example.com',
      username: testUsername,
      password: testPassword,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('USERNAME_EXISTS');
    }
  });

  test('logs in with correct credentials', async () => {
    const result = await login({
      email: testEmail,
      password: testPassword,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.user.email).toBe(testEmail);
      expect(result.data.token).toBeDefined();
    }
  });

  test('rejects wrong password', async () => {
    const result = await login({
      email: testEmail,
      password: 'wrongPassword123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('INVALID_CREDENTIALS');
    }
  });

  test('rejects non-existent user', async () => {
    const result = await login({
      email: 'nonexistent@example.com',
      password: testPassword,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe('INVALID_CREDENTIALS');
    }
  });

  test('verifies valid token', async () => {
    const loginResult = await login({
      email: testEmail,
      password: testPassword,
    });

    expect(loginResult.success).toBe(true);
    if (!loginResult.success) return;

    const verifyResult = await verify(loginResult.data.token);
    expect(verifyResult.success).toBe(true);
    if (verifyResult.success) {
      expect(verifyResult.data.email).toBe(testEmail);
    }
  });
});
