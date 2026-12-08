import { Router } from 'express';
import { API_ROUTES } from '@jual-lah/shared';
import { ApiError } from '../utils/api.js';

/**
 * Reserved route prefixes for future modules. Each returns 501 Not
 * Implemented until the module ships — no fake successful business data.
 */
export function createReservedModuleRouters(
  options: { exclude?: string[] } = {},
): Array<{ path: string; router: Router }> {
  const exclude = new Set(options.exclude ?? []);
  const notImplemented = (_req: unknown, _res: unknown, next: (err?: unknown) => void) => {
    next(new ApiError('This API module is not implemented yet.', 501));
  };

  return Object.values(API_ROUTES)
    .filter((path) => !exclude.has(path))
    .map((path) => {
    const router = Router();
    router.use(notImplemented);
      return { path, router };
    });
}
