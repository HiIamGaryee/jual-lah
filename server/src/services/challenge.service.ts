import { randomBytes } from 'node:crypto';
import { LoginChallenge } from '../models/login-challenge.model.js';
import { getEnv } from '../config/index.js';
import { sha256Hex } from '../utils/crypto.utils.js';

/**
 * Single-use Google login challenges.
 *
 * The browser receives a challenge id (cookie) and the backend stores a
 * hash of it together with the nonce passed to Google Identity Services.
 * Verification is atomic (findOneAndUpdate with consumedAt: null) so replay
 * and concurrent reuse are prevented.
 */
export async function createChallenge(): Promise<{ challengeId: string; nonce: string; ttlSeconds: number }> {
  const env = getEnv();
  const challengeId = randomBytes(24).toString('base64url');
  const nonce = randomBytes(16).toString('base64url');
  await LoginChallenge.create({
    nonce,
    challengeHash: sha256Hex(challengeId),
    expiresAt: new Date(Date.now() + env.LOGIN_CHALLENGE_TTL_SECONDS * 1000),
    consumedAt: null,
  });
  return { challengeId, nonce, ttlSeconds: env.LOGIN_CHALLENGE_TTL_SECONDS };
}

/** Verifies and atomically consumes the challenge; throws INVALID_CHALLENGE on failure. */
export async function consumeChallenge(challengeId: string, expectedNonce: string): Promise<void> {
  const challengeHash = sha256Hex(challengeId);
  const doc = await LoginChallenge.findOneAndUpdate(
    { challengeHash, consumedAt: null, expiresAt: { $gt: new Date() }, nonce: expectedNonce },
    { $set: { consumedAt: new Date() } },
    { new: false },
  );
  if (!doc) {
    throw new Error('INVALID_CHALLENGE');
  }
}
