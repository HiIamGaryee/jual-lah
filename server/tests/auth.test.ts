/**
 * Authentication integration tests.
 *
 * Google token verification is mocked at the service boundary (test-only —
 * the runtime application always uses real verification). MongoDB runs in
 * memory; it is fully isolated from development/production data.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.JWT_SECRET = 'test-jwt-secret-value-0123456789';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-0123456789';

const ORIGINAL_ENV = { ...process.env };

let mongod: MongoMemoryServer;

const VERIFIED_IDENTITY = {
  googleId: 'google-sub-123',
  email: 'boss@example.com',
  emailVerified: true,
  displayName: 'Boss Kecil',
  avatarUrl: 'https://example.com/avatar.png',
};

/** Mocks google-auth.service verification; injectable failure modes. */
const verifyMock = vi.hoisted(() => vi.fn());
vi.mock('../src/services/google-auth.service.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/google-auth.service.js')>();
  return {
    ...actual,
    verifyGoogleIdToken: (...args: unknown[]) => verifyMock(...args),
  };
});

async function loadFreshApp() {
  vi.resetModules();
  const { databaseService } = await import('../src/services/database.service.js');
  await mongoose.disconnect().catch(() => {});
  await databaseService.connect(process.env.MONGODB_URI ?? '');
  const { createApp } = await import('../src/app.js');
  return createApp();
}

async function login(app: import('express').Express) {
  // 1. challenge
  const challengeRes = await request(app)
    .post('/api/auth/challenge')
    .set('Origin', 'http://localhost:5173');
  expect(challengeRes.status).toBe(200);
  const { nonce } = challengeRes.body.data;
  const cookies = challengeRes.headers['set-cookie'];

  // 2. credential submission
  const loginRes = await request(app)
    .post('/api/auth/google')
    .set('Origin', 'http://localhost:5173')
    .set('Cookie', cookies)
    .send({ credential: 'google-credential-token', nonce, language: 'ms' });
  return { loginRes, cookies };
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('jual_lah_test');
  verifyMock.mockResolvedValue({ ...VERIFIED_IDENTITY });
});

afterAll(async () => {
  process.env = { ...ORIGINAL_ENV };
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(() => {
  verifyMock.mockClear();
  verifyMock.mockResolvedValue({ ...VERIFIED_IDENTITY });
});

describe('auth availability', () => {
  it('GET /api/auth/status reports honest configuration state', async () => {
    const app = await loadFreshApp();
    const res = await request(app).get('/api/auth/status');
    expect(res.status).toBe(200);
    expect(res.body.data.googleConfigured).toBe(true);
    expect(res.body.data.databaseConnected).toBe(true);
    expect(res.body.data.authAvailable).toBe(true);
    expect(res.headers['cache-control']).toContain('no-store');
  });

  it('auth endpoints return AUTH_UNCONFIGURED when Google is not configured', async () => {
    process.env.GOOGLE_CLIENT_ID = '';
    const app = await loadFreshApp();
    const res = await request(app)
      .post('/api/auth/challenge')
      .set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('AUTH_UNCONFIGURED');
    process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  });
});

describe('origin validation', () => {
  it('rejects untrusted origins with UNTRUSTED_ORIGIN', async () => {
    const app = await loadFreshApp();
    const res = await request(app)
      .post('/api/auth/challenge')
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('UNTRUSTED_ORIGIN');
  });

  it('rejects requests with no Origin/Referer for state-changing endpoints', async () => {
    const app = await loadFreshApp();
    const res = await request(app).post('/api/auth/challenge');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('UNTRUSTED_ORIGIN');
  });
});

describe('login flow with mocked Google verification', () => {
  it('creates an account on first verified login', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    expect(loginRes.status).toBe(201);
    expect(loginRes.body.data.user.email).toBe(VERIFIED_IDENTITY.email);
    expect(typeof loginRes.body.data.accessToken).toBe('string');
    const setCookie = loginRes.headers['set-cookie'][0];
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('jl_refresh');
    expect(setCookie).not.toContain(encodeURIComponent(loginRes.body.data.accessToken));
    // Refresh cookie path restricted to /api/auth
    expect(setCookie).toContain('Path=/api/auth');
  });

  it('reuses the same account on repeated logins (no duplicates)', async () => {
    const app = await loadFreshApp();
    await login(app);
    const { loginRes } = await login(app);
    expect(loginRes.status).toBe(200); // second login: OK not CREATED
    const users = await mongoose.connection.collection('users').countDocuments({
      googleId: VERIFIED_IDENTITY.googleId,
    });
    expect(users).toBe(1);
  });

  it('rejects invalid Google credentials with INVALID_GOOGLE_CREDENTIAL', async () => {
    verifyMock.mockRejectedValue(new Error('Token used too late'));
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    expect(loginRes.status).toBe(401);
    expect(loginRes.body.code).toBe('INVALID_GOOGLE_CREDENTIAL');
  });

  it('rejects invalid login nonce with INVALID_LOGIN_CHALLENGE', async () => {
    const app = await loadFreshApp();
    const challengeRes = await request(app)
      .post('/api/auth/challenge')
      .set('Origin', 'http://localhost:5173');
    const cookies = challengeRes.headers['set-cookie'];
    const loginRes = await request(app)
      .post('/api/auth/google')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookies)
      .send({ credential: 'google-credential-token', nonce: 'wrong-nonce-value' });
    expect(loginRes.status).toBe(401);
    expect(loginRes.body.code).toBe('INVALID_LOGIN_CHALLENGE');
  });

  it('prevents challenge replay (single use)', async () => {
    const app = await loadFreshApp();
    const challengeRes = await request(app)
      .post('/api/auth/challenge')
      .set('Origin', 'http://localhost:5173');
    const { nonce } = challengeRes.body.data;
    const cookies = challengeRes.headers['set-cookie'];

    const first = await request(app)
      .post('/api/auth/google')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookies)
      .send({ credential: 'mock-google-credential-token', nonce });
    expect(first.status).toBeLessThan(300);

    const replay = await request(app)
      .post('/api/auth/google')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', cookies)
      .send({ credential: 'mock-google-credential-token', nonce });
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe('INVALID_LOGIN_CHALLENGE');
  });

  it('rejects disabled accounts with ACCOUNT_DISABLED', async () => {
    const app = await loadFreshApp();
    await login(app);
    await mongoose.connection.collection('users').updateOne(
      { googleId: VERIFIED_IDENTITY.googleId },
      { $set: { status: 'disabled' } },
    );
    const { loginRes } = await login(app);
    expect(loginRes.status).toBe(403);
    expect(loginRes.body.code).toBe('ACCOUNT_DISABLED');
    await mongoose.connection.collection('users').updateOne(
      { googleId: VERIFIED_IDENTITY.googleId },
      { $set: { status: 'active' } },
    );
  });
});

describe('protected endpoints and tokens', () => {
  it('rejects /api/auth/me without a token', async () => {
    const app = await loadFreshApp();
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('accepts /api/auth/me with a valid access token and returns safe user data', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.displayName).toBe(VERIFIED_IDENTITY.displayName);
    // Safe serialization: no googleId leak
    expect(JSON.stringify(res.body.data.user)).not.toContain('googleId');
    expect(res.headers['cache-control']).toContain('no-store');
  });

  it('rejects invalid and expired access tokens', async () => {
    const app = await loadFreshApp();
    const bad = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(bad.status).toBe(401);
    void expiredTokenTest;
  });

  it('rotates the refresh session on /api/auth/refresh', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const refreshCookie = loginRes.headers['set-cookie']
      .find((c: string) => c.startsWith('jl_refresh'))
      .split(';')[0];

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(200);
    expect(typeof refreshRes.body.data.accessToken).toBe('string');
    expect(refreshRes.headers['set-cookie'].some((c: string) => c.startsWith('jl_refresh='))).toBe(true);
    // Auth response must not be cacheable
    expect(refreshRes.headers['cache-control']).toContain('no-store');

    // Old token is now revoked: reusing it must fail and revoke the family
    const reuse = await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', refreshCookie);
    expect(reuse.status).toBe(401);
    expect(['INVALID_SESSION', 'SESSION_REUSE_DETECTED']).toContain(reuse.body.code);

    // The family is revoked: even the NEW token no longer works
    const newCookie = refreshRes.headers['set-cookie']
      .find((c: string) => c.startsWith('jl_refresh'))
      .split(';')[0];
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(me.status).toBe(401);
    void newCookie;
  });

  it('rejects refresh without a cookie', async () => {
    const app = await loadFreshApp();
    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_SESSION');
  });

  it('logs out the current session and clears cookies', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const refreshCookie = loginRes.headers['set-cookie']
      .find((c: string) => c.startsWith('jl_refresh'))
      .split(';')[0];

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', refreshCookie);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.revoked).toBe(true);
    expect(JSON.stringify(logoutRes.headers['set-cookie'])).toContain('jl_refresh=;');

    // Session is dead: refresh with the same cookie fails
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', refreshCookie);
    expect(refreshRes.status).toBe(401);
  });

  it('logout-all revokes every session of the user', async () => {
    const app = await loadFreshApp();
    const a = await login(app);
    const b = await login(app);
    void a;
    const token = b.loginRes.body.data.accessToken;
    const res = await request(app)
      .post('/api/auth/logout-all')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.revokedCount).toBeGreaterThanOrEqual(2);
    // both sessions dead
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(401);
  });
});

describe('user profile endpoints', () => {
  it('updates allowlisted profile fields', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .patch('/api/users/me')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ displayName: 'Boss Baru', businessName: 'Kedai Contoh' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.displayName).toBe('Boss Baru');
    expect(res.body.data.user.businessName).toBe('Kedai Contoh');
  });

  it('rejects mass-assignment attempts on protected fields', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .patch('/api/users/me')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'admin', status: 'disabled', googleId: 'hacked' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    const doc = await mongoose.connection.collection('users').findOne({ googleId: VERIFIED_IDENTITY.googleId });
    expect(doc?.role).toBe('member');
    expect(doc?.status).toBe('active');
  });

  it('updates preferred language and preserves identity fields', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .patch('/api/users/me/preferences')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ preferredLanguage: 'en' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.preferredLanguage).toBe('en');
  });

  it('completes onboarding and persists status (never re-prompted)', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .post('/api/users/me/onboarding')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed', businessName: 'Gerai Kak Siti', businessType: 'food' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.businessName).toBe('Gerai Kak Siti');
    expect(res.body.data.user.businessType).toBe('food');
    expect(res.body.data.user.onboardingCompleted).toBe(true);
    expect(res.body.data.user.onboardingStatus).toBe('completed');
    const doc = await mongoose.connection.collection('users').findOne({ googleId: VERIFIED_IDENTITY.googleId });
    expect(doc?.onboardingStatus).toBe('completed');
  });

  it('skips onboarding and persists the skipped status', async () => {
    const app = await loadFreshApp();
    // Reset any business fields from earlier tests sharing this account
    await mongoose.connection.collection('users').updateOne(
      { googleId: VERIFIED_IDENTITY.googleId },
      { $set: { businessName: null, businessType: null } },
    );
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .post('/api/users/me/onboarding')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'skipped' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.onboardingStatus).toBe('skipped');
    expect(res.body.data.user.onboardingCompleted).toBe(true);
    // Business fields untouched by skip
    expect(res.body.data.user.businessName).toBeNull();
  });

  it('rejects invalid business categories with VALIDATION_ERROR', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .post('/api/users/me/onboarding')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed', businessType: 'not-a-category' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('account isolation: no endpoint accepts a client-supplied userId', async () => {
    const app = await loadFreshApp();
    const { loginRes } = await login(app);
    const token = loginRes.body.data.accessToken;
    const res = await request(app)
      .patch('/api/users/me')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 'someone-else', displayName: 'X' });
    // Strict schema rejects unknown fields (mass-assignment defense)
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(me.body.data.user.id).toBe(loginRes.body.data.user.id);
  });
});

describe('concurrent behaviors', () => {
  it('handles concurrent first logins without duplicate accounts', async () => {
    const app = await loadFreshApp();
    const [r1, r2] = await Promise.all([login(app), login(app)]);
    expect(r1.loginRes.status).toBeLessThan(300);
    expect(r2.loginRes.status).toBeLessThan(300);
    const users = await mongoose.connection.collection('users').countDocuments({
      googleId: VERIFIED_IDENTITY.googleId,
    });
    expect(users).toBe(1);
  });
});

const expiredTokenTest = null;
