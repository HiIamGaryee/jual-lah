import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

const ORIGINAL_ENV = { ...process.env };

/** Applies a test environment, then loads the app fresh so env caching resets. */
async function loadApp(envOverrides: Record<string, string | undefined>) {
  vi.resetModules();
  process.env.NODE_ENV = envOverrides.NODE_ENV ?? 'test';
  for (const [key, value] of Object.entries(envOverrides)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  const { createApp } = await import('../src/app.js');
  return createApp();
}

describe('environment validation', () => {
  it('rejects invalid NODE_ENV', async () => {
    process.env.NODE_ENV = 'staging';
    const { parseEnv } = await import('../src/config/env.js');
    expect(() => parseEnv(process.env)).toThrow(/Invalid environment configuration/);
  });

  it('accepts development with no credentials (unconfigured state)', async () => {
    const { parseEnv } = await import('../src/config/env.js');
    const env = parseEnv({ NODE_ENV: 'development' });
    expect(env.isMongoConfigured).toBe(false);
    expect(env.isGoogleConfigured).toBe(false);
    expect(env.isIlmuConfigured).toBe(false);
  });

  it('fails production startup when required configuration is missing', async () => {
    const { parseEnv } = await import('../src/config/env.js');
    expect(() =>
      parseEnv({ NODE_ENV: 'production', PORT: '5000', MONGODB_URI: 'mongodb://localhost:27017/test' }),
    ).toThrow(/Missing required production environment variables/);
  });

  it('passes production validation when all required variables are set', async () => {
    const { parseEnv } = await import('../src/config/env.js');
    const env = parseEnv({
      NODE_ENV: 'production',
      PORT: '5000',
      MONGODB_URI: 'mongodb://localhost:27017/test',
      GOOGLE_CLIENT_ID: 'client-id',
      JWT_SECRET: 'secret',
      JWT_REFRESH_SECRET: 'refresh-secret',
      ILMU_API_KEY: 'key',
      ILMU_BASE_URL: 'https://api.example.com',
      ILMU_MODEL: 'model',
    });
    expect(env.isMongoConfigured).toBe(true);
    expect(env.isAuthConfigured).toBe(true);
  });
});

describe('API foundation endpoints', () => {
  let request: typeof import('supertest').default;
  let app: Awaited<ReturnType<typeof loadApp>>;

  beforeAll(async () => {
    request = (await import('supertest')).default;
    app = await loadApp({});
  });

  afterAll(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('GET /api returns API information', async () => {
    const res = await request(app).get('/api');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('jual-lah-api');
    expect(res.body.data.endpoints.health).toBe('/api/health');
  });

  it('GET /api/health reports unconfigured database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('healthy');
    expect(res.body.data.database).toBe('unconfigured');
    expect(res.body.data.timestamp).toBeTruthy();
  });

  it('GET /api/ready returns 503 with dependency detail when unconfigured', async () => {
    const res = await request(app).get('/api/ready');
    expect(res.status).toBe(503);
    expect(res.body.data.status).toBe('unavailable');
    const database = res.body.data.dependencies.find((d: { name: string }) => d.name === 'database');
    expect(database.ready).toBe(false);
    expect(database.detail).toMatch(/MONGODB_URI/);
    const names = res.body.data.dependencies.map((d: { name: string }) => d.name);
    expect(names).toEqual(expect.arrayContaining(['database', 'google-auth', 'ilmu-ai']));
  });

  it('GET /api/health reflects real connection state when MongoDB URI is set', async () => {
    app = await loadApp({ MONGODB_URI: 'mongodb://127.0.0.1:59999/none' });
    const res = await request(app).get('/api/health');
    // No MongoDB running: status must NOT claim connected or fake unconfigured.
    expect(res.body.data.database).toBe('disconnected');
  });

  it('GET /api/unknown-route returns a 404 envelope', async () => {
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Route not found/);
  });

  it('reserved future module routes return 501, not fake success', async () => {
    for (const path of ['/api/recommendations']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(501);
      expect(res.body.success).toBe(false);
    }
  });

  it('product module is implemented: requires auth instead of 501', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('auth module responds with real endpoints (status) instead of 501', async () => {
    const res = await request(app).get('/api/auth/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.googleConfigured).toBe(false);
  });

  it('rejects origins outside the CORS allowlist with a clean 403 envelope', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('UNTRUSTED_ORIGIN');
  });

  it('accepts the configured localhost origin', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});

describe('database service', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.NODE_ENV = 'test';
  });

  it('reports unconfigured when no URI is provided', async () => {
    const { databaseService } = await import('../src/services/database.service.js');
    databaseService.configure('');
    expect(databaseService.isConfigured).toBe(false);
    expect(databaseService.status).toBe('unconfigured');
    expect(databaseService.isConnected).toBe(false);
  });

  it('maps mongoose readyState to a real status', async () => {
    const mongoose = (await import('mongoose')).default;
    const { databaseService } = await import('../src/services/database.service.js');
    databaseService.configure('mongodb://127.0.0.1:59999/none');
    // readyState 0 = disconnected at this point (no connect call).
    expect(databaseService.status).toBe('disconnected');
    expect(mongoose.connection.readyState).toBe(0);
  });
});
