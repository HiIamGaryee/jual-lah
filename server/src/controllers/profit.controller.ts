import type { Request, Response } from 'express';
import { getEnv } from '../config/index.js';
import { databaseService } from '../services/database.service.js';
import { profitService, ProfitError } from '../services/profit.service.js';
import { sendSuccess } from '../utils/api.js';
import { applyNoStore } from '../utils/cookie.utils.js';

const STATUS_MAP: Record<string, number> = {
  PRODUCT_NOT_FOUND: 404,
  PRODUCT_ARCHIVED: 400,
  INVALID_PROMOTION: 400,
  VALIDATION_ERROR: 400,
  DATABASE_UNAVAILABLE: 503,
  UNAUTHORIZED: 401,
};

function handleError(error: unknown, res: Response): void {
  if (error instanceof ProfitError) {
    const status = STATUS_MAP[error.code] ?? 400;
    res.status(status).json({ success: false, message: error.code, code: error.code });
    return;
  }
  const message = error instanceof Error ? error.message : '';
  if (STATUS_MAP[message]) {
    res.status(STATUS_MAP[message]).json({ success: false, message, code: message });
    return;
  }
  console.error('[profit] unexpected error:', message);
  res.status(500).json({ success: false, message: 'PROFIT_INTERNAL_ERROR', code: 'PROFIT_INTERNAL_ERROR' });
}

function requireDatabase(res: Response): boolean {
  if (!databaseService.isConnected) {
    res.status(503).json({ success: false, message: 'DATABASE_UNAVAILABLE', code: 'DATABASE_UNAVAILABLE' });
    return false;
  }
  return true;
}

function requireAuth(req: Request): string {
  if (!req.authUser) {
    throw new ProfitError('UNAUTHORIZED');
  }
  return req.authUser.id;
}

/** POST /api/profit/evaluate — deterministic transaction evaluation. */
export async function postEvaluate(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res)) return;
    const userId = requireAuth(req);
    const output = await profitService.evaluate(userId, req.body);
    applyNoStore(res);
    sendSuccess(res, output, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** POST /api/profit/compare — compare up to 4 scenarios. */
export async function postCompare(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res)) return;
    const userId = requireAuth(req);
    const result = await profitService.compare(userId, req.body.scenarios);
    applyNoStore(res);
    sendSuccess(res, result, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** POST /api/profit/simulate — campaign volume simulation. */
export async function postSimulate(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res)) return;
    const userId = requireAuth(req);
    const { simulationInputs, ...request } = req.body;
    const result = await profitService.simulate(userId, request, simulationInputs.transactionCount);
    applyNoStore(res);
    sendSuccess(res, result, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

/** POST /api/profit/simulate-simple — standalone Profit Simulator. */
export async function postSimulateSimple(req: Request, res: Response): Promise<void> {
  try {
    if (!requireDatabase(res)) return;
    const userId = requireAuth(req);
    const output = await profitService.simulateSimple(userId, req.body);
    applyNoStore(res);
    sendSuccess(res, output, 'OK');
  } catch (error) {
    handleError(error, res);
  }
}

void getEnv;
