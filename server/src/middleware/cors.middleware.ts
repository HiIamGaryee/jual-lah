import type { CorsOptions } from 'cors';
import { getEnv } from '../config/index.js';

/**
 * CORS allowlist built from CLIENT_ORIGINS. Vercel and Render are separate
 * origins, so the list is explicit and configurable per environment.
 */
export function buildCorsOptions(): CorsOptions {
  const env = getEnv();
  const allowlist = new Set<string>([...env.CLIENT_ORIGINS, env.CLIENT_URL]);

  return {
    origin(origin, callback) {
      // Allow same-origin / server-to-server requests with no Origin header.
      if (!origin || allowlist.has(origin)) {
        callback(null, true);
        return;
      }
      // Callback without error + false => no CORS headers; the request still
      // reaches a dedicated rejection middleware for a clean 403 envelope.
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  };
}
