import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.middleware.js';
import { validateTrustedOrigin } from '../middleware/origin.middleware.js';
import { authRateLimiter, challengeRateLimiter, refreshRateLimiter } from '../middleware/auth-rate-limit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { googleLoginSchema, refreshSchema } from '../schemas/auth.schema.js';
import {
  getAuthStatus,
  postChallenge,
  postGoogleLogin,
  postRefresh,
  postLogout,
  postLogoutAll,
  getMe,
} from '../controllers/auth.controller.js';

/**
 * Authentication routes.
 *
 * Origin validation + rate limiting protect all state-changing endpoints;
 * refresh/logout read the httpOnly cookie; /me requires a Bearer token.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.get('/status', getAuthStatus);
  router.post('/challenge', validateTrustedOrigin, challengeRateLimiter, postChallenge);
  router.post('/google', validateTrustedOrigin, authRateLimiter, validateBody(googleLoginSchema), postGoogleLogin);
  router.post('/refresh', validateTrustedOrigin, refreshRateLimiter, validateBody(refreshSchema), postRefresh);
  router.post('/logout', validateTrustedOrigin, refreshRateLimiter, postLogout);
  router.post('/logout-all', validateTrustedOrigin, requireAuth, authRateLimiter, postLogoutAll);
  router.get('/me', requireAuth, getMe);

  void optionalAuth; // exported for future routes that need soft auth
  return router;
}
