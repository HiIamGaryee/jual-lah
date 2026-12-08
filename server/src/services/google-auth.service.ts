import { OAuth2Client } from 'google-auth-library';
import { getEnv } from '../config/index.js';

export interface VerifiedGoogleIdentity {
  googleId: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
}

const client = new OAuth2Client();

/**
 * Server-side Google ID token verification using Google Auth Library.
 *
 * Verifies signature, issuer, audience (configured client id), expiration,
 * and required identity claims. Never merely decodes the payload.
 */
export async function verifyGoogleIdToken(credential: string): Promise<VerifiedGoogleIdentity> {
  const env = getEnv();

  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error('GOOGLE_PAYLOAD_MISSING');
  }
  if (!payload.sub || !payload.email) {
    throw new Error('GOOGLE_CLAIMS_MISSING');
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    displayName: payload.name ?? payload.email.split('@')[0] ?? 'Peniaga',
    avatarUrl: payload.picture ?? null,
  };
}
