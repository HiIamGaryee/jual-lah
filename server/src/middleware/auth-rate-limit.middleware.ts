import { createRateLimiter } from './rate-limit.middleware.js';

/**
 * Stricter limits for authentication endpoints — enough for legitimate
 * interactive use, hostile to brute forcing. Separate buckets per behavior.
 */
export const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 });
export const challengeRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 });
export const refreshRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 });
