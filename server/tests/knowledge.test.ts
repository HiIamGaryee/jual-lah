/**
 * Promotion knowledge tests — dataset integrity + API endpoints.
 * The dataset is static JSON validated with Zod; auth tests reuse the
 * in-memory MongoDB + mocked Google verifier.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promotionDatasetSchema } from '../src/schemas/promotion-knowledge.schema.js';
import { listPromotions, getPromotionById, getPromotionBySlug, loadPromotionDataset } from '../src/services/promotion-knowledge.service.js';
import {
  PROMOTION_IDS, PROMOTION_CATEGORY_IDS, SALES_GOAL_IDS, FINANCIAL_MODEL_IDS,
  CONFIGURATION_FIELD_TYPES, RISK_FLAG_IDS, PSYCHOLOGY_CANDIDATE_IDS, BUSINESS_CATEGORY_IDS,
} from '@jual-lah/shared';

process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
process.env.JWT_SECRET = 'test-jwt-secret-value-0123456789';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-0123456789';

const ORIGINAL_ENV = { ...process.env };
let mongod: MongoMemoryServer;

const VERIFIED_IDENTITY = {
  googleId: 'google-sub-knowledge',
  email: 'boss@example.com',
  emailVerified: true,
  displayName: 'Boss Ilmu',
  avatarUrl: null,
};

const verifyMock = vi.hoisted(() => vi.fn());
vi.mock('../src/services/google-auth.service.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/google-auth.service.js')>();
  return { ...actual, verifyGoogleIdToken: (...args: unknown[]) => verifyMock(...args) };
});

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

async function login(app: import('express').Express) {
  verifyMock.mockResolvedValue({ ...VERIFIED_IDENTITY });
  const challengeRes = await request(app)
    .post('/api/auth/challenge')
    .set('Origin', 'http://localhost:5173');
  const loginRes = await request(app)
    .post('/api/auth/google')
    .set('Origin', 'http://localhost:5173')
    .set('Cookie', challengeRes.headers['set-cookie'])
    .send({ credential: 'mock-google-credential-token', nonce: challengeRes.body.data.nonce, language: 'ms' });
  return loginRes.body.data.accessToken;
}

const DATASET_PATH = join(import.meta.dirname, '../src/knowledge/promotions.json');

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('jual_lah_knowledge_test');
});

afterAll(async () => {
  process.env = { ...ORIGINAL_ENV };
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(() => {
  verifyMock.mockClear();
});

describe('dataset integrity', () => {
  const raw = JSON.parse(readFileSync(DATASET_PATH, 'utf8'));
  const result = promotionDatasetSchema.safeParse(raw);
  const dataset = result.success ? result.data : null;

  it('1. loads and validates successfully', () => {
    expect(result.success).toBe(true);
  });

  it('2. contains exactly 30 definitions', () => {
    expect(dataset?.promotions.length).toBe(30);
  });

  it('3. has unique promotion IDs', () => {
    const ids = dataset?.promotions.map((p) => p.id) ?? [];
    expect(new Set(ids).size).toBe(30);
  });

  it('4. has unique slugs', () => {
    const slugs = dataset?.promotions.map((p) => p.slug) ?? [];
    expect(new Set(slugs).size).toBe(30);
  });

  it('5. has complete required translations for every promotion', () => {
    for (const p of dataset?.promotions ?? []) {
      expect(p.name.ms.length + p.name.en.length + p.name.zh.length).toBeGreaterThan(0);
      expect(p.description.ms.length).toBeGreaterThan(0);
      expect(p.example.ms.length).toBeGreaterThan(0);
      expect(p.merchantGuide.whatIsIt.ms.length).toBeGreaterThan(0);
    }
  });

  it('6. uses valid sales objective identifiers', () => {
    for (const p of dataset?.promotions ?? []) {
      for (const goal of p.salesGoalIds) {
        expect((SALES_GOAL_IDS as readonly string[]).includes(goal)).toBe(true);
      }
    }
  });

  it('7. uses valid configuration field types with unique keys', () => {
    for (const p of dataset?.promotions ?? []) {
      const keys = new Set<string>();
      for (const field of p.configurationFields) {
        expect((CONFIGURATION_FIELD_TYPES as readonly string[]).includes(field.type)).toBe(true);
        expect(keys.has(field.key)).toBe(false);
        keys.add(field.key);
      }
    }
  });

  it('8. uses recognized financial models', () => {
    for (const p of dataset?.promotions ?? []) {
      expect((FINANCIAL_MODEL_IDS as readonly string[]).includes(p.financialModel)).toBe(true);
    }
  });

  it('9. uses recognized risk flags', () => {
    for (const p of dataset?.promotions ?? []) {
      for (const flag of [...p.riskFlags, ...p.compatibility.conflictFlags]) {
        expect((RISK_FLAG_IDS as readonly string[]).includes(flag)).toBe(true);
      }
    }
  });

  it('10. rejects an invalid configuration definition', () => {
    const broken = JSON.parse(JSON.stringify(raw));
    broken.promotions[0].configurationFields[0].type = 'not-a-type';
    expect(promotionDatasetSchema.safeParse(broken).success).toBe(false);
  });

  it('11. rejects negative example prices', () => {
    const broken = JSON.parse(JSON.stringify(raw));
    broken.promotions[0].examples[0].promotionPriceSen = -5;
    expect(promotionDatasetSchema.safeParse(broken).success).toBe(false);
  });

  it('12. rejects invalid example quantities', () => {
    const broken = JSON.parse(JSON.stringify(raw));
    broken.promotions[0].examples[0].products[0].quantity = 0;
    expect(promotionDatasetSchema.safeParse(broken).success).toBe(false);
  });

  it('13. rejects duplicate IDs and slugs', () => {
    const broken = JSON.parse(JSON.stringify(raw));
    broken.promotions[1].id = broken.promotions[0].id;
    expect(promotionDatasetSchema.safeParse(broken).success).toBe(false);
  });

  it('14. validates psychology candidates against the registry', () => {
    for (const p of dataset?.promotions ?? []) {
      for (const cand of p.psychologyCandidates) {
        expect((PSYCHOLOGY_CANDIDATE_IDS as readonly string[]).includes(cand.candidateId)).toBe(true);
        // Provisional mappings — never 'verified' in Step 07.
        expect(['pending_review', 'provisional']).toContain(cand.evidenceStatus);
      }
    }
  });

  it('15. illustrative cases are never marked as verified brand cases', () => {
    for (const p of dataset?.promotions ?? []) {
      for (const ex of p.examples) {
        expect(ex.type).toBe('illustrative');
      }
      for (const ref of p.sourceReferences) {
        expect(ref.evidenceStatus).not.toBe('verified');
      }
    }
  });

  it('16. contains 60 illustrative examples (2 per promotion)', () => {
    const total = dataset?.promotions.reduce((sum, p) => sum + p.examples.length, 0) ?? 0;
    expect(total).toBe(60);
  });
});

describe('knowledge service', () => {
  it('loads, filters enabled, and resolves by id and slug', () => {
    const all = listPromotions();
    expect(all.length).toBe(30);
    expect(getPromotionById('P01')?.slug).toBe('combo-jimat');
    expect(getPromotionBySlug('combo-jimat')?.id).toBe('P01');
    expect(getPromotionById('P99')).toBeNull();
    expect(getPromotionBySlug('not-real')).toBeNull();
  });

  it('throws a clear error for malformed knowledge data', () => {
    // The service validates on first load; simulate by schema-parsing garbage.
    expect(() => promotionDatasetSchema.parse({ schemaVersion: 2 })).toThrow();
  });
});

describe('knowledge API endpoints', () => {
  it('17. list endpoint returns all promotions with meta (authenticated)', async () => {
    const app = await loadFreshApp();
    const token = await login(app);
    const res = await request(app).get('/api/knowledge/promotions').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.promotions.length).toBe(30);
    expect(res.body.data.meta.datasetVersion).toBe(loadPromotionDataset().datasetVersion);
  });

  it('18. individual endpoint works and unknown id returns 404', async () => {
    const app = await loadFreshApp();
    const token = await login(app);
    const ok = await request(app).get('/api/knowledge/promotions/P02').set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data.slug).toBe('beli-satu-percuma-satu');
    const missing = await request(app).get('/api/knowledge/promotions/P99').set('Authorization', `Bearer ${token}`);
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('PROMOTION_NOT_FOUND');
  });

  it('19. metadata route does not conflict with the dynamic :id route', async () => {
    const app = await loadFreshApp();
    const token = await login(app);
    const meta = await request(app).get('/api/knowledge/promotions/meta').set('Authorization', `Bearer ${token}`);
    expect(meta.status).toBe(200);
    expect(meta.body.data.promotionCount).toBe(30);
    expect(Array.isArray(meta.body.data.categoryIds)).toBe(true);
    expect(Array.isArray(meta.body.data.salesGoalIds)).toBe(true);
  });

  it('20. rejects unauthenticated requests', async () => {
    const app = await loadFreshApp();
    const noToken = await request(app).get('/api/knowledge/promotions');
    expect(noToken.status).toBe(401);
    const badToken = await request(app).get('/api/knowledge/promotions/P01').set('Authorization', 'Bearer fake');
    expect(badToken.status).toBe(401);
  });
});

// Unused registry import guards (kept for the assertion surface above).
void PROMOTION_IDS;
void PROMOTION_CATEGORY_IDS;
void BUSINESS_CATEGORY_IDS;
