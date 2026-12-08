import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateTrustedOrigin } from '../middleware/origin.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  evaluateRequestSchema, compareRequestSchema, simulateRequestSchema, simulatorSimpleSchema,
} from '../schemas/profit.schema.js';
import {
  postEvaluate, postCompare, postSimulate, postSimulateSimple,
} from '../controllers/profit.controller.js';

/** Financial API routes — authenticated, server-authoritative products. */
export function createProfitRouter(): Router {
  const router = Router();

  router.post('/evaluate', validateTrustedOrigin, requireAuth, validateBody(evaluateRequestSchema), postEvaluate);
  router.post('/compare', validateTrustedOrigin, requireAuth, validateBody(compareRequestSchema), postCompare);
  router.post('/simulate', validateTrustedOrigin, requireAuth, validateBody(simulateRequestSchema), postSimulate);
  router.post('/simulate-simple', validateTrustedOrigin, requireAuth, validateBody(simulatorSimpleSchema), postSimulateSimple);

  return router;
}
