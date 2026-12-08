import type { Request, Response } from 'express';
import { getEnv } from '../config/index.js';
import { databaseService } from '../services/database.service.js';
import { verifyGoogleIdToken } from '../services/google-auth.service.js';
import { createChallenge, consumeChallenge } from '../services/challenge.service.js';
import {
  createSession,
  rotateSession,
  revokeByToken,
  revokeAllForUser,
} from '../services/session.service.js';
import { findOrCreateUser, serializeUser } from '../services/user.service.js';
import { User } from '../models/user.model.js';
import { signAccessToken } from '../services/token.service.js';
import { REFRESH_COOKIE, CHALLENGE_COOKIE, setRefreshCookie, setChallengeCookie, clearAuthCookies, authCookieOptions, applyNoStore } from '../utils/cookie.utils.js';
import { ApiError, sendSuccess } from '../utils/api.js';
import type { Locale } from '@jual-lah/shared';

const AUTH_ERROR_STATUS: Record<string, number> = {
  AUTH_UNCONFIGURED: 503,
  DATABASE_UNAVAILABLE: 503,
  INVALID_GOOGLE_CREDENTIAL: 401,
  INVALID_LOGIN_CHALLENGE: 401,
  INVALID_SESSION: 401,
  SESSION_EXPIRED: 401,
  SESSION_REUSE_DETECTED: 401,
  UNAUTHORIZED: 401,
  ACCOUNT_DISABLED: 403,
  UNTRUSTED_ORIGIN: 403,
  RATE_LIMITED: 429,
  VALIDATION_ERROR: 400,
};

/** Machine-readable auth error with safe, non-leaking message. */
export class AuthError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'AuthError';
  }
}

/** Maps thrown errors to the standard envelope with machine-readable codes. */
export function handleAuthError(error: unknown, res: Response): void {
  if (error instanceof AuthError) {
    res.status(AUTH_ERROR_STATUS[error.code] ?? 400).json({ success: false, message: error.code, code: error.code });
    return;
  }
  if (error instanceof ApiError) {
    const code = AUTH_ERROR_STATUS[error.message] ? error.message : 'UNAUTHORIZED';
    res
      .status(AUTH_ERROR_STATUS[code] ?? error.statusCode)
      .json({ success: false, message: code, code });
    return;
  }
  const message = error instanceof Error ? error.message : '';
  if (AUTH_ERROR_STATUS[message]) {
    res.status(AUTH_ERROR_STATUS[message]).json({ success: false, message, code: message });
    return;
  }
  if (message.startsWith('INVALID_CHALLENGE')) {
    res.status(401).json({ success: false, message: 'INVALID_LOGIN_CHALLENGE', code: 'INVALID_LOGIN_CHALLENGE' });
    return;
  }
  console.error('[auth] unexpected error:', error instanceof Error ? error.message : error);
  res.status(500).json({ success: false, message: 'AUTH_INTERNAL_ERROR', code: 'AUTH_INTERNAL_ERROR' });
}

function requireConfigured(): void {
  const env = getEnv();
  if (!env.isGoogleConfigured) throw new AuthError('AUTH_UNCONFIGURED');
}

function requireDatabase(): void {
  if (!databaseService.isConnected) throw new AuthError('DATABASE_UNAVAILABLE');
}

/** GET /api/auth/status — truthful configuration availability. */
export function getAuthStatus(_req: Request, res: Response): void {
  const env = getEnv();
  applyNoStore(res);
  sendSuccess(
    res,
    {
      googleConfigured: env.isGoogleConfigured,
      databaseConfigured: env.isMongoConfigured,
      databaseConnected: databaseService.isConnected,
      authAvailable: env.isGoogleConfigured && databaseService.isConnected,
    },
    'OK',
  );
}

/** POST /api/auth/challenge — issues a single-use login challenge. */
export async function postChallenge(req: Request, res: Response): Promise<void> {
  try {
    requireConfigured();
    requireDatabase();
    const { challengeId, nonce, ttlSeconds } = await createChallenge();
    setChallengeCookie(res, challengeId, getEnv(), ttlSeconds);
    applyNoStore(res);
    sendSuccess(res, { nonce, expiresIn: ttlSeconds }, 'OK');
    void req;
  } catch (error) {
    handleAuthError(error, res);
  }
}

/** POST /api/auth/google — verifies credential, finds/creates user, issues session. */
export async function postGoogleLogin(req: Request, res: Response): Promise<void> {
  try {
    requireConfigured();
    requireDatabase();

    const { credential, nonce } = req.body as { credential: string; nonce: string };
    const challengeCookie = req.cookies?.[REFRESH_COOKIE.replace('jl_refresh', 'jl_challenge')];

    // Verify and consume the single-use challenge (replay-safe).
    if (!challengeCookie || typeof challengeCookie !== 'string') {
      throw new AuthError('INVALID_LOGIN_CHALLENGE');
    }
    await consumeChallenge(challengeCookie, nonce);

    // Server-side Google token verification.
    let identity;
    try {
      identity = await verifyGoogleIdToken(credential);
    } catch {
      throw new AuthError('INVALID_GOOGLE_CREDENTIAL');
    }

    // Initial language comes from the public preference for first-time users.
    const initialLanguage: Locale =
      req.body?.language === 'en' || req.body?.language === 'zh' || req.body?.language === 'ms'
        ? req.body.language
        : 'ms';

    const { user, created } = await findOrCreateUser(identity, initialLanguage);
    if (user.status !== 'active') {
      throw new AuthError('ACCOUNT_DISABLED');
    }

    const { doc: session, token: refreshToken } = await createSession(
      String(user._id),
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
    );
    const accessToken = signAccessToken(String(user._id), session.sessionFamilyId);

    const env = getEnv();
    setRefreshCookie(res, refreshToken, env, 7 * 24 * 3600);
    clearChallengeCookieOnly(res, env);
    applyNoStore(res);

    sendSuccess(
      res,
      {
        user: serializeUser(user),
        accessToken,
        isNewUser: created,
      },
      created ? 'ACCOUNT_CREATED' : 'OK',
      created ? 201 : 200,
    );
  } catch (error) {
    handleAuthError(error, res);
  }
}

function clearChallengeCookieOnly(res: Response, env: ReturnType<typeof getEnv>): void {
  res.clearCookie(CHALLENGE_COOKIE, authCookieOptions({ env, maxAgeSeconds: 0 }));
}

/** POST /api/auth/refresh — rotates the session, issues a new access token. */
export async function postRefresh(req: Request, res: Response): Promise<void> {
  try {
    requireDatabase();
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    if (typeof rawToken !== 'string' || rawToken.length === 0) {
      throw new AuthError('INVALID_SESSION');
    }
    const { newToken, session } = await rotateSession(rawToken);
    const accessToken = signAccessToken(String(session.userId), session.sessionFamilyId);
    setRefreshCookie(res, newToken, getEnv(), 7 * 24 * 3600);
    applyNoStore(res);
    const user = await User.findById(session.userId);
    if (!user || user.status !== 'active') {
      throw new AuthError('ACCOUNT_DISABLED');
    }
    sendSuccess(res, { user: serializeUser(user), accessToken }, 'OK');
  } catch (error) {
    const env = getEnv();
    clearAuthCookies(res, env);
    handleAuthError(error, res);
  }
}

/** POST /api/auth/logout — revokes the current session and clears cookies. */
export async function postLogout(req: Request, res: Response): Promise<void> {
  try {
    requireDatabase();
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    let revoked = false;
    if (typeof rawToken === 'string' && rawToken.length > 0) {
      revoked = await revokeByToken(rawToken);
    }
    clearAuthCookies(res, getEnv());
    applyNoStore(res);
    sendSuccess(res, { revoked }, 'OK');
  } catch (error) {
    handleAuthError(error, res);
  }
}

/** POST /api/auth/logout-all — revokes every session of the authenticated user. */
export async function postLogoutAll(req: Request, res: Response): Promise<void> {
  try {
    requireDatabase();
    if (!req.authUser) throw new AuthError('UNAUTHORIZED');
    const revokedCount = await revokeAllForUser(req.authUser.id);
    clearAuthCookies(res, getEnv());
    applyNoStore(res);
    sendSuccess(res, { revokedCount }, 'OK');
  } catch (error) {
    handleAuthError(error, res);
  }
}

/** GET /api/auth/me — authenticated user profile. */
export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    if (!req.authUser) throw new AuthError('UNAUTHORIZED');
    applyNoStore(res);
    sendSuccess(res, { user: serializeUser(req.authUser.doc) }, 'OK');
  } catch (error) {
    handleAuthError(error, res);
  }
}
