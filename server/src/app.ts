import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { SERVER_PORT } from '@jual-lah/shared';
import { getEnv } from './config/index.js';
import { databaseService } from './services/database.service.js';
import { buildCorsOptions } from './middleware/cors.middleware.js';
import { globalErrorHandler } from './middleware/error.middleware.js';
import { requestLogger } from './middleware/request-logger.middleware.js';
import { apiRateLimiter } from './middleware/rate-limit.middleware.js';
import { ApiError } from './utils/api.js';
import { createHealthRouter } from './routes/health.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createUserRouter } from './routes/user.routes.js';
import { createProductRouter } from './routes/product.routes.js';
import { createKnowledgeRouter } from './routes/knowledge.routes.js';
import { createProfitRouter } from './routes/profit.routes.js';
import { createReservedModuleRouters } from './routes/reserved.routes.js';
import { DEFAULT_REQUEST_SIZE, notFoundHandler } from './utils/api.js';

/**
 * Builds the Express application. Kept separate from server.ts so tests can
 * exercise the full middleware stack via supertest without opening a port.
 */
export function createApp(): express.Express {
  const env = getEnv();
  const app = express();

  // Register the configured MongoDB URI so health/readiness reflect the real
  // state even before (or without) a successful connection attempt.
  databaseService.configure(env.MONGODB_URI);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  // Reject disallowed origins with the standard error envelope (CORS pass-through alone would 500).
  app.use((req, _res, next) => {
    const origin = req.headers.origin;
    if (!origin) {
      next();
      return;
    }
    const env = getEnv();
    const allowed = new Set<string>([...env.CLIENT_ORIGINS, env.CLIENT_URL]);
    if (allowed.has(origin)) {
      next();
      return;
    }
    next(new ApiError('UNTRUSTED_ORIGIN', 403));
  });
  app.use(express.json({ limit: DEFAULT_REQUEST_SIZE }));
  app.use(express.urlencoded({ extended: true, limit: DEFAULT_REQUEST_SIZE }));
  app.use(cookieParser());
  app.use(requestLogger);

  // Health endpoints bypass the rate limiter so probes are never throttled.
  app.use('/api', createHealthRouter());
  app.use('/api', apiRateLimiter);

  app.use('/api/auth', createAuthRouter());
  app.use('/api/users', createUserRouter());
  app.use('/api/products', createProductRouter());
  app.use('/api/knowledge', createKnowledgeRouter());
  app.use('/api/profit', createProfitRouter());

  for (const { path, router } of createReservedModuleRouters({ exclude: ['/api/auth', '/api/users', '/api/products', '/api/profit'] })) {
    app.use(path, router);
  }

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

/** Starts the HTTP server and returns the bound port for logging. */
export function startServer(app: express.Express): Promise<number> {
  const env = getEnv();
  const port = env.PORT || SERVER_PORT;

  return new Promise((resolve, reject) => {
    const server = app.listen(port, '0.0.0.0', () => resolve(port));
    server.on('error', reject);
  });
}
