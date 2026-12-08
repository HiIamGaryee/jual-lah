import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from '../utils/api.js';

/** Validates req.body against a Zod schema; replaces it with parsed output. */
export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      next(new ApiError('VALIDATION_ERROR', 400));
      return;
    }
    req.body = result.data;
    next();
  };
}
