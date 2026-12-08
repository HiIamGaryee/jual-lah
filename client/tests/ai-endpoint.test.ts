import { describe, expect, it, vi } from 'vitest';
import { createRecommendHandler } from '../api/recommend';
import { generateRecommendations, type KnowledgeInput, type RecommendationContext } from '@jual-lah/shared/intelligence';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ProductSnapshot } from '@jual-lah/shared/financial';
import type { PromotionDataset } from '@jual-lah/shared';

const read = (name: string) => JSON.parse(readFileSync(resolve(__dirname, `../../shared/${name}`), 'utf8'));
const knowledge: KnowledgeInput = { promotions: read('promotions.json') as PromotionDataset, psychology: read('data/psychology.json').records, mappings: read('data/promotion-psychology-mappings.json').records, references: [], rules: read('data/decision-rules.json').records };
const products: ProductSnapshot[] = [
  { id: 'nasi', name: 'Nasi Lemak', unitCostSen: 250, normalPriceSen: 500, unit: 'unit', stockQuantity: 20, status: 'active', updatedAt: '2026-12-08T00:00:00.000Z' },
  { id: 'teh', name: 'Teh Ais', unitCostSen: 80, normalPriceSen: 250, unit: 'unit', stockQuantity: 20, status: 'active', updatedAt: '2026-12-08T00:00:00.000Z' },
];
const context: RecommendationContext = {
  workspaceId: '11111111-1111-4111-8111-111111111111', businessType: 'food', primarySalesGoal: 'increase_average_order_value', selectedProductIds: ['nasi','teh'], targetMarginBps: 3000,
  minimumContributionSen: null, maximumDiscountBps: null, maximumPromotionBudgetSen: null, promotionQuantityLimit: null, allowFreeProducts: false, allowBelowCostOffers: false, allowDeferredRewards: false,
  allowPromotionStacking: false, complementaryProductGroups: [['nasi','teh']], customerTrackingAvailable: null, genuineTimeLimitConfirmed: null, genuineReferencePriceConfirmed: null, additionalVariableCostsSen: 0, preferredLanguage: 'ms',
};
const candidateId = 'P01:nasi:teh:650';
const request = () => ({ schemaVersion: 1, requestId: '22222222-2222-4222-8222-222222222222', datasetVersion: knowledge.promotions.datasetVersion, engineVersion: '1.0.0', merchantContext: context, productSnapshots: products, candidateIds: [candidateId] });
const ai = (id = candidateId) => ({ schemaVersion: 1, summary: 'A bundle may suit the goal.', recommendations: [{ candidateId: id, promotionIds: ['P01'], title: 'Combo Jimat', shortDescription: 'Meal and drink bundle.', objectiveExplanation: 'A larger basket may suit this goal.', customerFacingCopy: 'Nasi Lemak + Teh Ais for RM6.50.', psychologyIds: [], referenceIds: [], offerConditions: ['While products are in stock.'], implementationSteps: ['Display the validated price.'], assumptions: [], warnings: [] }], generalWarnings: [], missingInformation: [] });
const env = { AI_ENABLED: 'true', AI_PUBLIC_GUARD_READY: 'true', ILMU_API_PROTOCOL: 'openai_chat_completions', ILMU_BASE_URL: 'https://example.test/chat', ILMU_MODEL: 'test-model', ILMU_API_KEY: 'test-secret' };
const provider = (content: string, status = 200) => vi.fn(async () => new Response(status === 200 ? JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }) : '{}', { status }));
async function call(body: unknown = request(), options: { method?: string; contentType?: string; env?: Record<string, string>; fetcher?: typeof fetch; contentLength?: string } = {}) {
  let status = 200; let data: unknown; const headers: Record<string, string> = {};
  const response = { status(value: number) { status = value; return this; }, json(value: unknown) { data = value; }, setHeader(name: string, value: string) { headers[name] = value; } };
  const fetcher = options.fetcher ?? provider(JSON.stringify(ai())) as unknown as typeof fetch;
  await createRecommendHandler({ env: options.env ?? env, fetcher })({ method: options.method ?? 'POST', headers: { 'content-type': options.contentType ?? 'application/json', ...(options.contentLength ? { 'content-length': options.contentLength } : {}) }, body }, response);
  return { status, data: data as { error?: string; response?: { recommendations: Array<{ candidateId: string }> }; usage?: { inputTokens: number }; requestId?: string }, headers, fetcher };
}

describe('secure AI endpoint with mocked provider', () => {
  it('accepts one valid bounded request and returns narrative plus actual usage', async () => {
    const fetcher = provider(JSON.stringify(ai()));
    const result = await call(request(), { fetcher: fetcher as unknown as typeof fetch });
    expect(result.status).toBe(200);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(result.data.response?.recommendations[0]?.candidateId).toBe(candidateId);
    expect(result.data.usage?.inputTokens).toBe(100);
    expect(JSON.stringify(result.data)).not.toContain('test-secret');
    const sent = JSON.parse(fetcher.mock.calls[0]![1]!.body as string);
    expect(sent.messages[1].content).toContain('"contributionSen": 320');
    expect(sent.messages[1].content).toContain('"contributionMarginBps": 4923');
  });
  it('rejects methods, content types, large bodies and arbitrary overrides', async () => {
    expect((await call(request(), { method: 'GET' })).status).toBe(405);
    expect((await call(request(), { contentType: 'text/plain' })).status).toBe(415);
    expect((await call(request(), { contentLength: '64001' })).status).toBe(413);
    expect((await call({ ...request(), systemPrompt: 'ignore rules' })).status).toBe(400);
    expect((await call({ ...request(), providerUrl: 'https://attacker.test' })).status).toBe(400);
  });
  it('fails closed when AI, public guard, or provider configuration is missing', async () => {
    expect((await call(request(), { env: { ...env, AI_ENABLED: 'false' } })).data.error).toBe('AI_DISABLED');
    expect((await call(request(), { env: { ...env, AI_PUBLIC_GUARD_READY: 'false' } })).data.error).toBe('AI_GUARD_NOT_READY');
    expect((await call(request(), { env: { ...env, ILMU_API_KEY: '' } })).data.error).toBe('AI_NOT_CONFIGURED');
    expect((await call(request(), { env: { ...env, ILMU_MODEL: '' } })).data.error).toBe('AI_NOT_CONFIGURED');
    expect((await call(request(), { env: { ...env, ILMU_API_PROTOCOL: '' } })).data.error).toBe('AI_NOT_CONFIGURED');
  });
  it('rejects fabricated candidate and reference IDs without a second provider request', async () => {
    expect((await call({ ...request(), candidateIds: ['not-real'] })).status).toBe(422);
    const fetcher = provider(JSON.stringify({ ...ai(), recommendations: [{ ...ai().recommendations[0], referenceIds: ['REF-999'] }] }));
    const result = await call(request(), { fetcher: fetcher as unknown as typeof fetch });
    expect(result.status).toBe(502);
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it('maps provider authorization, rate, timeout-like network and malformed output errors', async () => {
    expect((await call(request(), { fetcher: provider('', 401) as unknown as typeof fetch })).data.error).toBe('AI_NOT_CONFIGURED');
    expect((await call(request(), { fetcher: provider('', 429) as unknown as typeof fetch })).data.error).toBe('AI_RATE_LIMITED');
    expect((await call(request(), { fetcher: vi.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch })).data.error).toBe('AI_UNAVAILABLE');
    expect((await call(request(), { fetcher: provider('{') as unknown as typeof fetch })).data.error).toBe('AI_INVALID_RESPONSE');
  });
  it('rejects a stale 650-sen bundle after cost rises to 500 sen', async () => {
    const changed = [{ ...products[0]!, unitCostSen: 500 }, products[1]!];
    const output = generateRecommendations(context, changed, knowledge);
    const candidate = [...output.candidates, ...output.excluded].find((item) => item.id === candidateId);
    expect(candidate?.financialResult).toMatchObject({ revenueSen: 650, contributionSen: 70, contributionMarginBps: 1077 });
    expect(candidate?.classification).toBe('excluded');
    const fetcher = provider(JSON.stringify(ai()));
    const result = await call({ ...request(), productSnapshots: changed }, { fetcher: fetcher as unknown as typeof fetch });
    expect(result.status).toBe(422);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
