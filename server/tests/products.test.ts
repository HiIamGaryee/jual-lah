/**
 * Product module integration tests — in-memory MongoDB (fully isolated),
 * Google verification mocked at the service boundary.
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
  googleId: 'google-sub-products',
  email: 'boss@example.com',
  emailVerified: true,
  displayName: 'Boss Produk',
  avatarUrl: null,
};

const OTHER_IDENTITY = {
  googleId: 'google-sub-other',
  email: 'other@example.com',
  emailVerified: true,
  displayName: 'Boss Lain',
  avatarUrl: null,
};

const verifyMock = vi.hoisted(() => vi.fn());
vi.mock('../src/services/google-auth.service.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/google-auth.service.js')>();
  return {
    ...actual,
    verifyGoogleIdToken: (...args: unknown[]) => verifyMock(...args),
  };
});

/** Drops all collections so every test starts from a clean database. */
async function resetDatabase() {
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
}

async function loadFreshApp() {
  vi.resetModules();
  const { databaseService } = await import('../src/services/database.service.js');
  if (mongoose.connection.readyState !== 1) {
    await mongoose.disconnect().catch(() => {});
    await databaseService.connect(process.env.MONGODB_URI ?? '');
  }
  await resetDatabase();
  const { createApp } = await import('../src/app.js');
  return createApp();
}

async function loginAs(app: import('express').Express, identity: typeof VERIFIED_IDENTITY) {
  verifyMock.mockResolvedValue({ ...identity });
  const challengeRes = await request(app)
    .post('/api/auth/challenge')
    .set('Origin', 'http://localhost:5173');
  const { nonce } = challengeRes.body.data;
  const loginRes = await request(app)
    .post('/api/auth/google')
    .set('Origin', 'http://localhost:5173')
    .set('Cookie', challengeRes.headers['set-cookie'])
    .send({ credential: 'mock-google-credential-token', nonce, language: 'ms' });
  return loginRes.body.data.accessToken;
}

const VALID_PRODUCT = {
  name: 'Kopi Susu',
  category: 'beverage',
  costPriceSen: 300,
  sellingPriceSen: 700,
  unit: 'cup',
  description: 'Kopi susu dengan gula Melaka.',
  stockQuantity: 50,
};

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('jual_lah_products_test');
});

afterAll(async () => {
  process.env = { ...ORIGINAL_ENV };
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(() => {
  verifyMock.mockClear();
});

describe('product CRUD', () => {
  it('creates a product and returns safe serialized data', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app)
      .post('/api/products')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send(VALID_PRODUCT);
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Kopi Susu');
    expect(res.body.data.sellingPriceSen).toBe(700);
    // Safe serialization: no userId
    expect(JSON.stringify(res.body.data)).not.toContain('userId');
    expect(res.headers['cache-control']).toContain('no-store');
  });

  it('lists products with pagination metadata', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);
    await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send({ ...VALID_PRODUCT, name: 'Teh Ais' });
    const res = await request(app).get('/api/products').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBe(2);
    expect(res.body.data.pagination.total).toBe(2);
    expect(res.body.data.pagination.totalPages).toBe(1);
  });

  it('retrieves one product by id', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);
    const res = await request(app)
      .get(`/api/products/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Kopi Susu');
  });

  it('updates allowlisted fields only', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);
    const res = await request(app)
      .patch(`/api/products/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ sellingPriceSen: 800 });
    expect(res.status).toBe(200);
    expect(res.body.data.sellingPriceSen).toBe(800);
    expect(res.body.data.costPriceSen).toBe(300);
  });

  it('deletes a product and confirms removal', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);
    const del = await request(app)
      .delete(`/api/products/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.data.deleted).toBe(true);
    const after = await request(app)
      .get(`/api/products/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(after.status).toBe(404);
  });

  it('archives and restores products', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);

    const archived = await request(app)
      .patch(`/api/products/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'archived' });
    expect(archived.body.data.status).toBe('archived');

    // Default list excludes archived
    const activeList = await request(app).get('/api/products').set('Authorization', `Bearer ${token}`);
    expect(activeList.body.data.items.length).toBe(0);

    // Archived filter includes it
    const archivedList = await request(app)
      .get('/api/products?status=archived')
      .set('Authorization', `Bearer ${token}`);
    expect(archivedList.body.data.items.length).toBe(1);

    const restored = await request(app)
      .patch(`/api/products/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'active' });
    expect(restored.body.data.status).toBe('active');
  });
});

describe('search, filter, sort, pagination', () => {
  async function seedVariety() {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const items = [
      { name: 'Kopi Susu', category: 'beverage', costPriceSen: 300, sellingPriceSen: 700 },
      { name: 'Nasi Lemak', category: 'food', costPriceSen: 250, sellingPriceSen: 500 },
      { name: 'Kuih Lapis', category: 'bakery', costPriceSen: 100, sellingPriceSen: 150 },
      { name: 'Teh Tarik', category: 'beverage', costPriceSen: 80, sellingPriceSen: 250 },
    ];
    for (const item of items) {
      await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(item);
    }
    return { app, token };
  }

  it('searches case-insensitively by name', async () => {
    const { app, token } = await seedVariety();
    const res = await request(app).get('/api/products?search=kOPi').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.items.map((i: { name: string }) => i.name)).toEqual(['Kopi Susu']);
  });

  it('escapes regex metacharacters in search', async () => {
    const { app, token } = await seedVariety();
    const res = await request(app).get('/api/products?search=.*').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.items.length).toBe(0);
  });

  it('filters by category', async () => {
    const { app, token } = await seedVariety();
    const res = await request(app).get('/api/products?category=beverage').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.items.length).toBe(2);
    expect(res.body.data.items.every((i: { category: string }) => i.category === 'beverage')).toBe(true);
  });

  it('sorts by name and price', async () => {
    const { app, token } = await seedVariety();
    const asc = await request(app).get('/api/products?sort=name_asc').set('Authorization', `Bearer ${token}`);
    expect(asc.body.data.items.map((i: { name: string }) => i.name)[0]).toBe('Kopi Susu');
    const priceHigh = await request(app).get('/api/products?sort=price_high').set('Authorization', `Bearer ${token}`);
    expect(priceHigh.body.data.items[0].sellingPriceSen).toBe(700);
    const priceLow = await request(app).get('/api/products?sort=price_low').set('Authorization', `Bearer ${token}`);
    expect(priceLow.body.data.items[0].sellingPriceSen).toBe(150);
    const profitHigh = await request(app).get('/api/products?sort=profit_high').set('Authorization', `Bearer ${token}`);
    // Kopi Susu (400 sen) and Nasi Lemak (250) tie on price desc; both above Teh Tarik (170)
    expect(profitHigh.body.data.items[0].name).toBe('Kopi Susu');
  });

  it('paginates with limit and page', async () => {
    const { app, token } = await seedVariety();
    const res = await request(app).get('/api/products?limit=2&page=2&sort=name_asc').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.items.length).toBe(2);
    expect(res.body.data.pagination.page).toBe(2);
    expect(res.body.data.pagination.totalPages).toBe(2);
  });

  it('rejects limit above the maximum', async () => {
    const { app, token } = await seedVariety();
    const res = await request(app).get('/api/products?limit=500').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('validation', () => {
  it('rejects empty and whitespace-only names', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    for (const name of ['', '   ']) {
      const res = await request(app)
        .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
        .send({ ...VALID_PRODUCT, name });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects invalid categories', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, category: 'not-a-category' });
    expect(res.status).toBe(400);
  });

  it('rejects negative cost and selling price', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const neg = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, costPriceSen: -10 });
    expect(neg.status).toBe(400);
    const negSell = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, sellingPriceSen: -1 });
    expect(negSell.status).toBe(400);
  });

  it('rejects non-integer sen values', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, costPriceSen: 3.5 });
    expect(res.status).toBe(400);
  });

  it('allows zero-cost products', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, costPriceSen: 0 });
    expect(res.status).toBe(201);
    expect(res.body.data.costPriceSen).toBe(0);
  });

  it('allows loss-making products (no silent block)', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`)
      .send({ ...VALID_PRODUCT, costPriceSen: 900, sellingPriceSen: 700 });
    expect(res.status).toBe(201);
  });

  it('rejects mass-assignment of protected fields', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send(VALID_PRODUCT);
    const res = await request(app)
      .patch(`/api/products/${created.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ userId: 'someone-else', _id: 'hack', createdAt: '2020-01-01' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid MongoDB ids with 404', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    const res = await request(app).get('/api/products/not-an-id').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('PRODUCT_NOT_FOUND');
  });
});

describe('ownership enforcement', () => {
  async function setupTwoUsers() {
    const app = await loadFreshApp();
    const tokenA = await loginAs(app, VERIFIED_IDENTITY);
    const tokenB = await loginAs(app, OTHER_IDENTITY);
    const created = await request(app)
      .post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${tokenA}`)
      .send(VALID_PRODUCT);
    return { app, tokenA, tokenB, productId: created.body.data.id };
  }

  it('rejects cross-user read', async () => {
    const { app, tokenB, productId } = await setupTwoUsers();
    const res = await request(app).get(`/api/products/${productId}`).set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(404);
  });

  it('rejects cross-user update', async () => {
    const { app, tokenA, tokenB, productId } = await setupTwoUsers();
    const res = await request(app)
      .patch(`/api/products/${productId}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ sellingPriceSen: 999 });
    expect(res.status).toBe(404);
    const check = await request(app).get(`/api/products/${productId}`).set('Authorization', `Bearer ${tokenA}`);
    expect(check.body.data.sellingPriceSen).toBe(700);
  });

  it('rejects cross-user delete', async () => {
    const { app, tokenA, tokenB, productId } = await setupTwoUsers();
    const res = await request(app)
      .delete(`/api/products/${productId}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(404);
    const check = await request(app).get(`/api/products/${productId}`).set('Authorization', `Bearer ${tokenA}`);
    expect(check.status).toBe(200);
  });

  it('never lists another user\'s products', async () => {
    const { app, tokenB } = await setupTwoUsers();
    const res = await request(app).get('/api/products?status=all').set('Authorization', `Bearer ${tokenB}`);
    expect(res.body.data.items.length).toBe(0);
  });

  it('requires authentication', async () => {
    const app = await loadFreshApp();
    const noToken = await request(app).get('/api/products');
    expect(noToken.status).toBe(401);
    const badToken = await request(app).get('/api/products').set('Authorization', 'Bearer fake');
    expect(badToken.status).toBe(401);
  });
});

describe('product summary', () => {
  it('returns real counts including archived separation', async () => {
    const app = await loadFreshApp();
    const token = await loginAs(app, VERIFIED_IDENTITY);
    await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send({ ...VALID_PRODUCT, category: 'beverage' });
    await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send({ ...VALID_PRODUCT, name: 'Nasi Lemak', category: 'food' });
    const second = await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${token}`).send({ ...VALID_PRODUCT, name: 'Kuih', category: 'bakery' });
    await request(app)
      .patch(`/api/products/${second.body.data.id}`)
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'archived' });

    const res = await request(app).get('/api/products/summary').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalActive).toBe(2);
    expect(res.body.data.totalArchived).toBe(1);
    expect(res.body.data.totalSaved).toBe(3);
    expect(res.body.data.categoriesUsed).toBe(2);
  });

  it('is scoped to the requesting user', async () => {
    const app = await loadFreshApp();
    const tokenA = await loginAs(app, VERIFIED_IDENTITY);
    await request(app).post('/api/products').set('Origin', 'http://localhost:5173').set('Authorization', `Bearer ${tokenA}`).send(VALID_PRODUCT);
    const tokenB = await loginAs(app, OTHER_IDENTITY);
    const res = await request(app).get('/api/products/summary').set('Authorization', `Bearer ${tokenB}`);
    expect(res.body.data.totalActive).toBe(0);
    expect(res.body.data.totalSaved).toBe(0);
  });
});

describe('financial calculations (server util)', () => {
  it('computes the spec example exactly', async () => {
    const { calculateProductProfit } = await import('../src/utils/product-calculations.js');
    const r = calculateProductProfit(300, 700);
    expect(r.profitSen).toBe(400);
    expect(r.marginPercent).toBeCloseTo(57.14, 2);
    expect(r.status).toBe('profit');
  });

  it('handles zero, break-even, loss and zero-price states', async () => {
    const { calculateProductProfit } = await import('../src/utils/product-calculations.js');
    expect(calculateProductProfit(0, 700).status).toBe('profit');
    expect(calculateProductProfit(500, 500).status).toBe('break-even');
    expect(calculateProductProfit(900, 700).status).toBe('loss');
    const zero = calculateProductProfit(300, 0);
    expect(zero.status).toBe('zero-price');
    expect(zero.marginPercent).toBeNull();
  });
});
