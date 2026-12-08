import type { Response } from 'express';
import type { ServerEnv } from '../config/env.js';

export const REFRESH_COOKIE = 'jl_refresh';
export const CHALLENGE_COOKIE = 'jl_challenge';
/** Cookie path restricted to auth endpoints (refresh, logout, challenge). */
export const AUTH_COOKIE_PATH = '/api/auth';

interface CookieOptionsInput {
  env: ServerEnv;
  maxAgeSeconds: number;
}

/**
 * Consistent host-only cookie options (no hardcoded Domain attribute).
 * Secure defaults to on unless NODE_ENV is development/test or explicitly
 * overridden via AUTH_COOKIE_SECURE.
 */
export function authCookieOptions({ env, maxAgeSeconds }: CookieOptionsInput) {
  const secure =
    env.AUTH_COOKIE_SECURE ?? (env.NODE_ENV === 'development' || env.NODE_ENV === 'test' ? false : true);
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path: AUTH_COOKIE_PATH,
    maxAge: maxAgeSeconds * 1000,
  };
}

export function setRefreshCookie(res: Response, token: string, env: ServerEnv, maxAgeSeconds: number): void {
  res.cookie(REFRESH_COOKIE, token, authCookieOptions({ env, maxAgeSeconds }));
}

export function setChallengeCookie(res: Response, challengeId: string, env: ServerEnv, maxAgeSeconds: number): void {
  res.cookie(CHALLENGE_COOKIE, challengeId, authCookieOptions({ env, maxAgeSeconds }));
}

/** Clears with the exact same attributes used when setting. */
export function clearAuthCookies(res: Response, env: ServerEnv): void {
  res.clearCookie(REFRESH_COOKIE, authCookieOptions({ env, maxAgeSeconds: 0 }));
  res.clearCookie(CHALLENGE_COOKIE, authCookieOptions({ env, maxAgeSeconds: 0 }));
}

/** Sensitive responses must never be cached. */
export function applyNoStore(res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
}
