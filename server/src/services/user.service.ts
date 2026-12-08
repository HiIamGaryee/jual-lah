import { User, serializeUser, type UserDoc } from '../models/user.model.js';
import type { VerifiedGoogleIdentity } from './google-auth.service.js';
import type { Locale } from '@jual-lah/shared';

export class UserErrors {
  static readonly DISABLED = 'ACCOUNT_DISABLED';
}

/**
 * Finds the account by the verified Google subject identifier, creating it on
 * first login. Concurrent first logins are handled via the unique googleId
 * index: on duplicate-key error the existing account is re-fetched. The email
 * is informational only — accounts are never merged by email.
 */
export async function findOrCreateUser(
  identity: VerifiedGoogleIdentity,
  initialLanguage: Locale = 'ms',
): Promise<{ user: UserDoc; created: boolean }> {
  const existing = await User.findOne({ googleId: identity.googleId });
  if (existing) {
    // Refresh identity claims but never overwrite user-customized fields.
    existing.email = identity.email;
    existing.emailVerified = identity.emailVerified;
    existing.displayName = existing.displayName || identity.displayName;
    if (identity.avatarUrl && !existing.avatarUrl) {
      existing.avatarUrl = identity.avatarUrl;
    }
    existing.lastLoginAt = new Date();
    await existing.save();
    return { user: existing, created: false };
  }

  try {
    const created = await User.create({
      googleId: identity.googleId,
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: identity.displayName,
      avatarUrl: identity.avatarUrl,
      authProvider: 'google',
      role: 'member',
      status: 'active',
      preferredLanguage: initialLanguage,
      businessName: null,
      businessType: null,
      onboardingCompleted: false,
      lastLoginAt: new Date(),
    });
    return { user: created, created: true };
  } catch (error) {
    // Concurrent first login lost the race — re-read the winner's account.
    if (isDuplicateKeyError(error)) {
      const winner = await User.findOne({ googleId: identity.googleId });
      if (winner) return { user: winner, created: false };
    }
    throw error;
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

export async function getActiveUserById(id: string): Promise<UserDoc | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  const user = await User.findById(id);
  if (!user || user.status !== 'active') return null;
  return user;
}

export { serializeUser };
