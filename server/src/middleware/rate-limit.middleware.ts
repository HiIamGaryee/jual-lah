import rateLimit from 'express-rate-limit';
import { ApiError } from '../utils/api.js';

/**
 * Global API rate limiter. Generous enough for normal interactive use while
 * protecting against accidental loops and basic abuse.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
    });
  },
});

/** Reusable factory for stricter per-route limits (future auth endpoints). */
export const createRateLimiter = (options: { windowMs: number; limit: number }) =>
  rateLimit({
    ...options,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: () => {
      throw new ApiError('Too many requests. Please try again later.', 429);
    },
  });
