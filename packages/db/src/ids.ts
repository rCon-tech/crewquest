import { createHash, randomBytes } from 'node:crypto';

/** An unguessable game id for share links: 22 characters, about 128 bits. */
export function newGameId(): string {
  return randomBytes(16)
    .toString('base64url')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 22)
    .padEnd(22, '0');
}

/** A consent magic-link token, and the hash that is stored in its place. */
export function newConsentToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
