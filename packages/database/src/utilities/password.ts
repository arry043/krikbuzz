import argon2 from "argon2";

/**
 * OWASP-aligned Argon2id hashing parameters for Node.js.
 * - type: argon2id (hybrid resistance to side-channel and GPU cracking)
 * - memoryCost: 65536 KiB (64 MiB)
 * - timeCost: 3 iterations
 * - parallelism: 1 lane
 */
export const ARGON2_HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
  raw: false,
} as const;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Hashes a plaintext password with Argon2id and a unique random salt.
 * Preserves all whitespace and Unicode characters verbatim.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  if (
    typeof plainPassword !== "string" ||
    plainPassword.length < PASSWORD_MIN_LENGTH ||
    plainPassword.length > PASSWORD_MAX_LENGTH
  ) {
    throw new RangeError(
      `Password length must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
    );
  }
  return argon2.hash(plainPassword, ARGON2_HASH_OPTIONS);
}

/**
 * Verifies a plaintext password against a stored Argon2id hash.
 * Never throws on malformed hash strings; returns false instead.
 */
export async function verifyPassword(storedHash: string, plainPassword: string): Promise<boolean> {
  if (!storedHash || typeof plainPassword !== "string" || plainPassword.length === 0) {
    return false;
  }
  if (plainPassword.length > PASSWORD_MAX_LENGTH) {
    return false;
  }
  try {
    return await argon2.verify(storedHash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Checks whether a stored hash should be re-hashed with current Argon2id parameters.
 */
export function needsPasswordRehash(storedHash: string): boolean {
  try {
    return argon2.needsRehash(storedHash, ARGON2_HASH_OPTIONS);
  } catch {
    return false;
  }
}
