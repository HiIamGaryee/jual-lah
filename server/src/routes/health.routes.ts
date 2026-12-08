import { Router } from 'express';
import { getApiInfo, getHealth, getReadiness } from '../controllers/health.controller.js';

/**
 * Foundation routes: /api, /api/health, /api/ready.
 *
 * Route prefixes for future modules are mounted in app.ts with explicit
 * "not implemented" handlers so no fake success responses are returned.
 */
export function createHealthRouter(): Router {
  const router = Router();

  router.get('/', getApiInfo);
  router.get('/health', getHealth);
  router.get('/ready', getReadiness);

  return router;
}
