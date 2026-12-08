import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getPromotions, getPromotionsMeta, getPromotion } from '../controllers/knowledge.controller.js';

/**
 * Static knowledge routes — read-only, authenticated.
 * `/meta` is declared BEFORE `/:id` so the static path never matches the
 * dynamic route.
 */
export function createKnowledgeRouter(): Router {
  const router = Router();

  router.get('/promotions', requireAuth, getPromotions);
  router.get('/promotions/meta', requireAuth, getPromotionsMeta);
  router.get('/promotions/:id', requireAuth, getPromotion);

  return router;
}
