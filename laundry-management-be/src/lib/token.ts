import { createHash, randomBytes } from 'node:crypto';

/** Opaque session token: 32 random bytes, base64url (never equal to a user ID). */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Tokens are stored as SHA-256 hashes only. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
