import { randomBytes } from 'node:crypto';
import { RefreshSession, type RefreshSessionDoc } from '../models/refresh-session.model.js';
import { getEnv } from '../config/index.js';
import { sha256Hex } from '../utils/crypto.utils.js';

export class SessionErrors {
  static readonly INVALID = 'INVALID_SESSION';
  static readonly EXPIRED = 'SESSION_EXPIRED';
  static readonly REUSED = 'SESSION_REUSE_DETECTED';
}

/**
 * Refresh session lifecycle: creation, rotation with reuse detection, and
 * revocation. Refresh tokens are opaque 256-bit values; only their SHA-256
 * hash is persisted.
 */

function refreshTtlSeconds(): number {
  const env = getEnv();
  // JWT_REFRESH_EXPIRES_IN is a string like "7d" — parse simple day/hour forms.
  const match = /^(\d+)([dhm])$/.exec(env.JWT_REFRESH_EXPIRES_IN);
  if (!match) return 7 * 24 * 3600;
  const value = Number(match[1]);
  if (match[2] === 'd') return value * 24 * 3600;
  if (match[2] === 'h') return value * 3600;
  return value * 60;
}

function familyId(): string {
  return randomBytes(16).toString('hex');
}

export async function createSession(
  userId: string,
  userAgent: string | null,
): Promise<{ doc: RefreshSessionDoc; token: string }> {
  const token = randomBytes(32).toString('base64url');
  const doc = await RefreshSession.create({
    userId,
    tokenHash: sha256Hex(token),
    sessionFamilyId: familyId(),
    expiresAt: new Date(Date.now() + refreshTtlSeconds() * 1000),
    revokedAt: null,
    replacedBySessionId: null,
    userAgent: userAgent ? userAgent.slice(0, 180) : null,
  });
  return { doc, token };
}

export interface RotateResult {
  newToken: string;
  session: RefreshSessionDoc;
}

/**
 * Atomically rotates a valid session.
 *
 * Reuse detection: if the presented token belongs to a session that was
 * already rotated or revoked, the whole session family is revoked (possible
 * token theft) and an error is raised.
 */
export async function rotateSession(rawToken: string): Promise<RotateResult> {
  const tokenHash = sha256Hex(rawToken);
  const existing = await RefreshSession.findOne({ tokenHash });

  if (!existing || existing.expiresAt.getTime() < Date.now() || existing.revokedAt) {
    if (existing && existing.revokedAt && existing.sessionFamilyId) {
      // Possible reuse of a rotated/revoked token — revoke the family.
      await RefreshSession.updateMany(
        { sessionFamilyId: existing.sessionFamilyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new Error(SessionErrors.REUSED);
    }
    throw new Error(existing && existing.expiresAt.getTime() < Date.now() ? SessionErrors.EXPIRED : SessionErrors.INVALID);
  }

  const newToken = randomBytes(32).toString('base64url');
  // Atomic rotation: only one concurrent request wins the update.
  const rotated = await RefreshSession.findOneAndUpdate(
    { _id: existing._id, revokedAt: null, tokenHash },
    {
      $set: {
        revokedAt: new Date(),
        replacedBySessionId: 'pending',
      },
    },
    { new: true },
  );
  if (!rotated) {
    throw new Error(SessionErrors.INVALID);
  }

  const created = await RefreshSession.create({
    userId: existing.userId,
    tokenHash: sha256Hex(newToken),
    sessionFamilyId: existing.sessionFamilyId,
    expiresAt: new Date(Date.now() + refreshTtlSeconds() * 1000),
    revokedAt: null,
    replacedBySessionId: null,
    userAgent: existing.userAgent,
  });

  // Link the old session to its replacement (single write, best effort).
  await RefreshSession.updateOne({ _id: rotated._id }, { $set: { replacedBySessionId: String(created._id) } });

  return { newToken, session: created };
}

export async function revokeByToken(rawToken: string): Promise<boolean> {
  const result = await RefreshSession.updateOne(
    { tokenHash: sha256Hex(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  return result.modifiedCount > 0;
}

export async function revokeAllForUser(userId: string): Promise<number> {
  const result = await RefreshSession.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  return result.modifiedCount;
}

export async function isSessionFamilyActive(familyId: string): Promise<boolean> {
  const session = await RefreshSession.findOne({
    sessionFamilyId: familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
  return Boolean(session);
}
