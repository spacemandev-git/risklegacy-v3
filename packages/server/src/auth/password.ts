/**
 * Password Hashing Utilities
 * 
 * Uses Bun's native Argon2id implementation for secure password hashing.
 * Argon2id is the recommended algorithm for password hashing as it provides
 * resistance to both side-channel and GPU-based attacks.
 */

/**
 * Hash a password using Argon2id
 * 
 * @param password - The plain text password to hash
 * @returns The hashed password string
 */
export async function hashPassword(password: string): Promise<string> {
  return await Bun.password.hash(password, {
    algorithm: 'argon2id',
    memoryCost: 65536, // 64 MB
    timeCost: 3,       // 3 iterations
  });
}

/**
 * Verify a password against a hash
 * 
 * @param password - The plain text password to verify
 * @param hash - The stored hash to verify against
 * @returns True if the password matches, false otherwise
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, hash);
  } catch {
    // If verification fails due to invalid hash format, return false
    return false;
  }
}

/**
 * Check if a password meets minimum requirements
 * 
 * Requirements:
 * - At least 8 characters
 * - Contains at least one letter
 * - Contains at least one number
 * 
 * @param password - The password to validate
 * @returns Validation result with error message if invalid
 */
export function validatePasswordStrength(password: string): { valid: boolean; error?: string } {
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long' };
  }
  
  if (!/[a-zA-Z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one letter' };
  }
  
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one number' };
  }
  
  return { valid: true };
}
