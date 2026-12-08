import type { Request, Response } from 'express';
import { API_SERVICE_NAME } from '@jual-lah/shared';
import { getEnv } from '../config/index.js';
import { databaseService } from '../services/database.service.js';
import { sendSuccess } from '../utils/api.js';

/** GET /api — public API information. */
export function getApiInfo(_req: Request, res: Response): void {
  const env = getEnv();
  sendSuccess(res, {
    service: API_SERVICE_NAME,
    name: 'Jual Lah API',
    version: '0.1.0',
    environment: env.NODE_ENV,
    endpoints: {
      health: '/api/health',
      ready: '/api/ready',
    },
  }, 'Jual Lah API');
}

/** GET /api/health — application liveness; reports real database state. */
export function getHealth(_req: Request, res: Response): void {
  const dbStatus = databaseService.status;
  const healthy = dbStatus === 'connected' || dbStatus === 'unconfigured';
  const status = healthy ? 'healthy' : 'unhealthy';

  sendSuccess(
    res,
    {
      service: API_SERVICE_NAME,
      status,
      database: dbStatus,
      timestamp: new Date().toISOString(),
    },
    status === 'healthy' ? 'Service is healthy' : 'Service is degraded',
    200,
  );
}

/** GET /api/ready — dependency readiness with per-dependency detail. */
export function getReadiness(req: Request, res: Response): void {
  const env = getEnv();
  const dependencies: Array<{ name: string; ready: boolean; detail?: string }> = [];

  if (env.isMongoConfigured) {
    const connected = databaseService.isConnected;
    dependencies.push({
      name: 'database',
      ready: connected,
      detail: connected ? undefined : 'MongoDB is configured but not connected',
    });
  } else {
    dependencies.push({
      name: 'database',
      ready: false,
      detail: 'MONGODB_URI is not configured',
    });
  }

  if (!env.isGoogleConfigured) {
    dependencies.push({
      name: 'google-auth',
      ready: false,
      detail: 'GOOGLE_CLIENT_ID is not configured',
    });
  }

  if (!env.isIlmuConfigured) {
    dependencies.push({
      name: 'ilmu-ai',
      ready: false,
      detail: 'ILMU_API_KEY is not configured',
    });
  }

  const ready = dependencies.every((dep) => dep.ready);
  void req;

  sendSuccess(
    res,
    {
      service: API_SERVICE_NAME,
      status: ready ? 'ready' : 'unavailable',
      dependencies,
      timestamp: new Date().toISOString(),
    },
    ready ? 'Service is ready' : 'Service dependencies are not fully configured',
    ready ? 200 : 503,
  );
}
