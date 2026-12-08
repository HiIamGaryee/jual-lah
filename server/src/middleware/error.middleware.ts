import type { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/api.js';
import { getEnv } from '../config/index.js';

/** Global error handler: maps ApiError/HTTP errors to the standard envelope. */
export function globalErrorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) {
    _next(error);
    return;
  }

  let statusCode = 500;
  let message = 'Internal server error';

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof Error) {
    // Surface real messages for well-known HTTP-ish errors instead of masking them.
    if (error.name === 'ValidationError' || error.name === 'SyntaxError') {
      statusCode = 400;
      message = error.message;
    } else if (process.env.NODE_ENV !== 'production') {
      // In development, keep enough detail to debug.
      message = error.message;
    }
  }

  if (statusCode >= 500) {
    const env = getEnv();
    if (env.LOG_LEVEL !== 'error' || error instanceof Error) {
      console.error('[error]', error instanceof Error ? error.stack : error);
    }
  }

  const body: Record<string, unknown> = { success: false, message };
  // Machine-readable code for consistent frontend handling.
  if (message !== 'Internal server error') {
    body.code = message;
  }
  res.status(statusCode).json(body);
}
