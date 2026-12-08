import type { Request, Response } from 'express';
import {
  listPromotions, getPromotionById, getDatasetMeta,
} from '../services/promotion-knowledge.service.js';
import { sendSuccess } from '../utils/api.js';
import { PROMOTION_IDS } from '@jual-lah/shared';

/** GET /api/knowledge/promotions — all enabled promotion definitions. */
export function getPromotions(_req: Request, res: Response): void {
  sendSuccess(res, { promotions: listPromotions(), meta: getDatasetMeta() }, 'OK');
}

/** GET /api/knowledge/promotions/meta — categories, goals and dataset version. */
export function getPromotionsMeta(_req: Request, res: Response): void {
  const promotions = listPromotions();
  const categoryIds = [...new Set(promotions.flatMap((p) => p.categoryIds))];
  const salesGoalIds = [...new Set(promotions.flatMap((p) => p.salesGoalIds))];
  sendSuccess(res, { ...getDatasetMeta(), categoryIds, salesGoalIds }, 'OK');
}

/** GET /api/knowledge/promotions/:id — one promotion by ID (P01…P30). */
export function getPromotion(req: Request, res: Response): void {
  const id = req.params.id;
  // Validate the parameter against the stable registry — no open lookup.
  if (!(PROMOTION_IDS as readonly string[]).includes(id)) {
    res.status(404).json({ success: false, message: 'PROMOTION_NOT_FOUND', code: 'PROMOTION_NOT_FOUND' });
    return;
  }
  const promotion = getPromotionById(id);
  if (!promotion) {
    res.status(404).json({ success: false, message: 'PROMOTION_NOT_FOUND', code: 'PROMOTION_NOT_FOUND' });
    return;
  }
  sendSuccess(res, promotion, 'OK');
}
