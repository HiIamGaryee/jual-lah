import { z } from 'zod';

const csvOrigins = z
  .string()
  .default('http://localhost:5173')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  CLIENT_ORIGINS: csvOrigins,

  MONGODB_URI: z.string().default(''),

  GOOGLE_CLIENT_ID: z.string().default(''),

  JWT_SECRET: z.string().default(''),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().default(''),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  ILMU_API_KEY: z.string().default(''),
  ILMU_BASE_URL: z.string().default(''),
  ILMU_MODEL: z.string().default(''),

  JWT_ISSUER: z.string().default('jual-lah'),
  JWT_AUDIENCE: z.string().default('jual-lah-client'),
  AUTH_COOKIE_SECURE: z
    .enum(['auto', 'true', 'false'])
    .default('auto')
    .transform((v) => (v === 'auto' ? null : v === 'true')),
  LOGIN_CHALLENGE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export type ServerEnv = z.infer<typeof envSchema> & {
  /** True when MONGODB_URI is provided; false means development in unconfigured state. */
  isMongoConfigured: boolean;
  /** True when Google sign-in credentials are provided. */
  isGoogleConfigured: boolean;
  /** True when ILMU AI provider credentials are provided. */
  isIlmuConfigured: boolean;
  /** True when JWT secrets are provided. */
  isAuthConfigured: boolean;
};

const PRODUCTION_REQUIRED: ReadonlyArray<{ key: keyof z.infer<typeof envSchema>; label: string }> = [
  { key: 'MONGODB_URI', label: 'MONGODB_URI' },
  { key: 'GOOGLE_CLIENT_ID', label: 'GOOGLE_CLIENT_ID' },
  { key: 'JWT_SECRET', label: 'JWT_SECRET' },
  { key: 'JWT_REFRESH_SECRET', label: 'JWT_REFRESH_SECRET' },
  { key: 'ILMU_API_KEY', label: 'ILMU_API_KEY' },
  { key: 'ILMU_BASE_URL', label: 'ILMU_BASE_URL' },
  { key: 'ILMU_MODEL', label: 'ILMU_MODEL' },
];

/**
 * Parse and validate environment variables.
 *
 * Development may start in an explicitly unconfigured state (no MongoDB,
 * Google, or ILMU credentials). Production must fail loudly when required
 * configuration is missing — never silently fall back.
 */
export function parseEnv(source: NodeJS.ProcessEnv): ServerEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = parsed.data;

  if (env.NODE_ENV === 'production') {
    const missing = PRODUCTION_REQUIRED.filter((entry) => {
      const value = env[entry.key];
      return typeof value !== 'string' || value.trim().length === 0;
    }).map((entry) => entry.label);

    if (missing.length > 0) {
      throw new Error(
        `Missing required production environment variables: ${missing.join(', ')}. ` +
          'The server will not start in production with incomplete configuration.',
      );
    }
  }

  return {
    ...env,
    isMongoConfigured: env.MONGODB_URI.trim().length > 0,
    isGoogleConfigured: env.GOOGLE_CLIENT_ID.trim().length > 0,
    isIlmuConfigured: env.ILMU_API_KEY.trim().length > 0,
    isAuthConfigured: env.JWT_SECRET.trim().length > 0 && env.JWT_REFRESH_SECRET.trim().length > 0,
  };
}
