import type { Request, Response, NextFunction } from 'express';
import { getEnv } from '../config/index.js';

/**
 * Minimal request logger. Emits one line per request with method, path and
 * status. Replaceable by a structured logger in a later step.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    const env = getEnv();
    if (env.LOG_LEVEL === 'error') {
      return;
    }
    const duration = Date.now() - start;
    console.log(`[http] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
}
