import type { Request, Response } from 'express';
import { getEnv } from '../config/index.js';
import { databaseService } from '../services/database.service.js';
import { productService, ProductError } from '../services/product.service.js';
import { sendSuccess } from '../utils/api.js';
import { applyNoStore } from '../utils/cookie.utils.js';
import type { ProductQuery } from '../schemas/product.schema.js';

const STATUS_MAP: Record<string, number> = {
  PRODUCT_NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  DATABASE_UNAVAILABLE: 503,
  UNAUTHORIZED: 401,
};

function handleError(error: unknown, res: Response): void {
  if (error instanceof ProductError) {
    const status = STATUS_MAP[error.code] ?? 400;
    res.status(status).json({ success: false, message: error.code, code: error.code });
    return;
  }
  const message = error instanceof Error ? error.message : '';
  if (STATUS_MAP[message]) {
    res.status(STATUS_MAP[message]).json({ success: false, message, code: message });
    return;
  }
  if (message.includes('validation failed') || message.startsWith('Product validation')) {
    res.status(400).json({ success: false, message: 'VALIDATION_ERROR', code: 'VALIDATION_ERROR' });
    return;
  }
  console.error('[products] unexpected error:', message);
  res.status(500).json({ success: false, message: 'PRODUCT_INTERNAL_ERROR', code: 'PRODUCT_INTERNAL_ERROR' });
}

function requireDatabase(res: Response): boolean {
  if (!databaseService.isConnected) {
    res.status(503).json({ success: false, message: 'DATABASE_UNAVAILABLE', code: 'DATABASE_UNAVAILABLE' });
    return false;
  }
  return true;
}

/** GET /api/products — list with search/filter/sort/pagination, owner-scoped. */
export async function listProducts(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    const query = (req.query as unknown) as ProductQuery;
    const result = await productService.list(req.authUser.id, query);
    sendSuccess(res, result, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** GET /api/products/summary — real counts for the owner. */
export async function productSummary(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    const summary = await productService.summary(req.authUser.id);
    sendSuccess(res, summary, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** POST /api/products — create; userId from the auth context only. */
export async function createProduct(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    const product = await productService.create(req.authUser.id, req.body);
    applyNoStore(res);
    sendSuccess(res, product, 'CREATED', 201);
  } catch (error) {
    handleError(error, res);
  }
}

/** GET /api/products/:id — one product, owner-scoped (404 for others' products). */
export async function getProduct(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    const product = await productService.getById(req.authUser.id, req.params.id);
    applyNoStore(res);
    sendSuccess(res, product, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** PATCH /api/products/:id — allowlisted fields only. */
export async function updateProduct(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    const product = await productService.update(req.authUser.id, req.params.id, req.body);
    applyNoStore(res);
    sendSuccess(res, product, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** DELETE /api/products/:id — hard delete, owner-scoped, honest result. */
export async function deleteProduct(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res) || !req.authUser) return;
    await productService.remove(req.authUser.id, req.params.id);
    sendSuccess(res, { deleted: true }, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

void getEnv;
