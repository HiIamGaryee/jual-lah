import type { ApiResponse } from '@jual-lah/shared';
import type { Request, Response, NextFunction } from 'express';

export const DEFAULT_REQUEST_SIZE = '16kb';

/**
 * Standard success envelope. Every successful endpoint returns this shape.
 */
export function sendSuccess<T>(res: Response, data: T, message = 'OK', status = 200): Response {
  const payload: ApiResponse<T> = { success: true, message, data };
  return res.status(status).json(payload);
}

/**
 * Standard error envelope. Use `apiError` in route handlers to short-circuit
 * with a consistent shape; the global error handler uses it for thrown errors.
 */
export function sendError(res: Response, message: string, status = 500): Response {
  const payload: ApiResponse<never> = { success: false, message };
  return res.status(status).json(payload);
}

/** Error carrying an HTTP status; the global handler maps it directly. */
export class ApiError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'ApiError';
  }
}

export const notFoundHandler = (req: Request, res: Response): Response =>
  sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);

export const apiErrorAsync =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
