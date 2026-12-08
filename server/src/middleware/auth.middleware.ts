import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../services/token.service.js';
import { getActiveUserById } from '../services/user.service.js';
import { isSessionFamilyActive } from '../services/session.service.js';
import { ApiError } from '../utils/api.js';
import type { UserDoc } from '../models/user.model.js';

export interface AuthUser {
  id: string;
  sessionFamilyId: string;
  doc: UserDoc;
}

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthUser;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Requires a valid application access token, an active user, and a
 * non-revoked session family. Attaches the typed authUser context.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError('UNAUTHORIZED', 401);
    }
    const claims = verifyAccessToken(token);
    const user = await getActiveUserById(claims.sub);
    if (!user) {
      throw new ApiError('UNAUTHORIZED', 401);
    }
    const familyActive = await isSessionFamilyActive(claims.sid);
    if (!familyActive) {
      throw new ApiError('SESSION_EXPIRED', 401);
    }
    req.authUser = { id: claims.sub, sessionFamilyId: claims.sid, doc: user };
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    const name = error instanceof Error ? error.name : '';
    if (name === 'TokenExpiredError') {
      next(new ApiError('SESSION_EXPIRED', 401));
      return;
    }
    next(new ApiError('UNAUTHORIZED', 401));
  }
}

/** Attaches the user when a valid token is present; never rejects. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      next();
      return;
    }
    const claims = verifyAccessToken(token);
    const user = await getActiveUserById(claims.sub);
    if (user && (await isSessionFamilyActive(claims.sid))) {
      req.authUser = { id: claims.sub, sessionFamilyId: claims.sid, doc: user };
    }
    next();
  } catch {
    next();
  }
}
