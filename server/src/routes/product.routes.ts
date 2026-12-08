import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateTrustedOrigin } from '../middleware/origin.middleware.js';
import { authRateLimiter } from '../middleware/auth-rate-limit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createProductSchema, updateProductSchema, productQuerySchema } from '../schemas/product.schema.js';
import {
  listProducts,
  productSummary,
  createProduct,
  getProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/product.controller.js';

/** Product routes — all owner-scoped through requireAuth. */
export function createProductRouter(): Router {
  const router = Router();

  // Query params validated via safeParse (not body middleware).
  router.get('/', requireAuth, (req, res, next) => {
    const parsed = productQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: 'VALIDATION_ERROR', code: 'VALIDATION_ERROR' });
      return;
    }
    req.query = parsed.data as unknown as Record<string, string>;
    next();
  }, listProducts);

  router.get('/summary', requireAuth, productSummary);
  router.post('/', validateTrustedOrigin, requireAuth, authRateLimiter, validateBody(createProductSchema), createProduct);
  router.get('/:id', requireAuth, getProduct);
  router.patch('/:id', validateTrustedOrigin, requireAuth, authRateLimiter, validateBody(updateProductSchema), updateProduct);
  router.delete('/:id', validateTrustedOrigin, requireAuth, authRateLimiter, deleteProduct);

  return router;
}
