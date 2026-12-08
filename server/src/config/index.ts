import dotenv from 'dotenv';
import { parseEnv, type ServerEnv } from './env.js';

let cachedEnv: ServerEnv | null = null;

/**
 * Load and validate environment variables once per process.
 *
 * `dotenv` only fills in variables that are not already present, so values
 * injected by the hosting platform always win over the local .env file.
 */
export function getEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  dotenv.config();
  cachedEnv = parseEnv(process.env);
  return cachedEnv;
}

/** Test-only helper to reset the cached environment between test cases. */
export function resetEnvCache(): void {
  cachedEnv = null;
}
