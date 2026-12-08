import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateTrustedOrigin } from '../middleware/origin.middleware.js';
import { authRateLimiter } from '../middleware/auth-rate-limit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { updateProfileSchema, updatePreferencesSchema, completeOnboardingSchema, skipOnboardingSchema } from '../schemas/auth.schema.js';
import { patchProfile, patchPreferences, postOnboarding } from '../controllers/user.controller.js';

/** User profile routes — all ownership scoped to the authenticated user. */
export function createUserRouter(): Router {
  const router = Router();

  router.patch('/me', validateTrustedOrigin, requireAuth, authRateLimiter, validateBody(updateProfileSchema), patchProfile);
  router.post(
    '/me/onboarding',
    validateTrustedOrigin,
    requireAuth,
    authRateLimiter,
    validateBody(z.union([completeOnboardingSchema, skipOnboardingSchema])),
    postOnboarding,
  );
  router.patch('/me/preferences', validateTrustedOrigin, requireAuth, authRateLimiter, validateBody(updatePreferencesSchema), patchPreferences);

  return router;
}
