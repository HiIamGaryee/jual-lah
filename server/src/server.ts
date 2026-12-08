import mongoose from 'mongoose';
import { createApp, startServer } from './app.js';
import { getEnv } from './config/index.js';
import { databaseService } from './services/database.service.js';

/**
 * Production/development entrypoint.
 *
 * 1. Validates environment (fails fast in production on missing config).
 * 2. Connects MongoDB when configured; otherwise starts explicitly unconfigured.
 * 3. Starts the HTTP server bound to 0.0.0.0 on the environment port.
 * 4. Registers graceful shutdown handlers.
 */
async function bootstrap(): Promise<void> {
  const env = getEnv();

  console.log(`[server] starting in ${env.NODE_ENV} mode`);

  if (env.isMongoConfigured) {
    try {
      const status = await databaseService.connect(env.MONGODB_URI);
      console.log(`[database] ${status}`);
    } catch (error) {
      console.error(
        '[database] MongoDB connection failed:',
        error instanceof Error ? error.message : error,
      );
      if (env.NODE_ENV === 'production') {
        process.exit(1);
      }
      console.error('[database] continuing in development without a database connection');
    }
  } else {
    console.warn('[database] MONGODB_URI not configured — running in unconfigured state');
  }

  const app = createApp();
  const port = await startServer(app);
  console.log(`[server] listening on http://0.0.0.0:${port}`);

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`[server] ${signal} received — shutting down gracefully`);
    try {
      await databaseService.disconnect();
      await mongoose.connection.close();
      console.log('[server] shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('[server] error during shutdown:', error);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  console.error('[server] fatal startup error:', error instanceof Error ? error.message : error);
  process.exit(1);
});
