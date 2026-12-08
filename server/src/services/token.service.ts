import jwt from 'jsonwebtoken';
import { getEnv } from '../config/index.js';

/**
 * Application access token service.
 *
 * Short-lived JWTs with minimal claims only (internal user id + session
 * family). Algorithm, issuer and audience are explicit and verified —
 * unsigned or mismatched tokens are rejected.
 */
export interface AccessTokenClaims {
  sub: string;
  sid: string; // session family id
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

export function signAccessToken(userId: string, sessionFamilyId: string): string {
  const env = getEnv();
  return jwt.sign(
    { sid: sessionFamilyId },
    env.JWT_SECRET,
    {
      subject: String(userId),
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      algorithm: 'HS256',
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as unknown as jwt.SignOptions['expiresIn'],
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    algorithms: ['HS256'],
    complete: false,
  });
  if (typeof decoded === 'string' || !decoded.sub || typeof decoded.sid !== 'string') {
    throw new jwt.JsonWebTokenError('Invalid token claims');
  }
  return decoded as unknown as AccessTokenClaims;
}
