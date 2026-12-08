import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/index.js';
import { ApiError } from '../utils/api.js';

/**
 * Origin validation for state-changing auth endpoints.
 *
 * Validates the Origin/Referer headers against the configured allowlist and
 * enforces same-origin credentials posture. This is CSRF defense-in-depth on
 * top of SameSite=Lax cookies — CORS alone is not CSRF protection.
 */
export function validateTrustedOrigin(req: Request, _res: Response, next: NextFunction): void {
  const env = getEnv();
  const allowed = new Set<string>([...env.CLIENT_ORIGINS, env.CLIENT_URL]);

  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    if (!allowed.has(origin)) {
      next(new ApiError('UNTRUSTED_ORIGIN', 403));
      return;
    }
  } else if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowed.has(refOrigin)) {
        next(new ApiError('UNTRUSTED_ORIGIN', 403));
        return;
      }
    } catch {
      next(new ApiError('UNTRUSTED_ORIGIN', 403));
      return;
    }
  } else {
    // Neither Origin nor Referer: reject for cookie-authenticated mutations.
    next(new ApiError('UNTRUSTED_ORIGIN', 403));
    return;
  }

  // Sec-Fetch-Site, when present, must not be cross-site.
  const fetchSite = req.headers['sec-fetch-site'];
  if (typeof fetchSite === 'string' && ['cross-site', 'scheme'].includes(fetchSite)) {
    next(new ApiError('UNTRUSTED_ORIGIN', 403));
    return;
  }

  next();
}
