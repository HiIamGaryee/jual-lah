import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PromotionDataset } from '@jual-lah/shared';
import type { ProductSnapshot } from '@jual-lah/shared/financial';
import { evaluateCondition, evaluateGroup, executeRules, scoreCandidate, weightsSchema, generateRecommendations, recommendationContextSchema, type RecommendationContext, type KnowledgeInput } from '@jual-lah/shared/intelligence';

const read = (file: string) => JSON.parse(readFileSync(resolve(__dirname, `../../shared/${file}`), 'utf8')) as unknown;
const promotions = read('promotions.json') as PromotionDataset;
const knowledge: KnowledgeInput = {
  promotions, psychology: (read('data/psychology.json') as KnowledgeInput['psychology'] & { records: KnowledgeInput['psychology'] }).records,
  mappings: (read('data/promotion-psychology-mappings.json') as { records: KnowledgeInput['mappings'] }).records,
  references: [], rules: (read('data/decision-rules.json') as { records: KnowledgeInput['rules'] }).records,
};
const timestamp = '2026-12-08T00:00:00.000Z';
const products: ProductSnapshot[] = [
  { id: 'nasi', name: 'Nasi Lemak', unitCostSen: 250, normalPriceSen: 500, unit: 'unit', stockQuantity: 20, status: 'active', updatedAt: timestamp },
  { id: 'teh', name: 'Teh Ais', unitCostSen: 80, normalPriceSen: 250, unit: 'unit', stockQuantity: 20, status: 'active', updatedAt: timestamp },
  { id: 'karipap', name: 'Karipap', unitCostSen: 50, normalPriceSen: 150, unit: 'unit', stockQuantity: 20, status: 'active', updatedAt: timestamp },
];
const context: RecommendationContext = {
  workspaceId: '11111111-1111-4111-8111-111111111111', businessType: 'food', primarySalesGoal: 'increase_average_order_value',
  selectedProductIds: products.map((item) => item.id), targetMarginBps: 3000, minimumContributionSen: null, maximumDiscountBps: null,
  maximumPromotionBudgetSen: null, promotionQuantityLimit: null, allowFreeProducts: true, allowBelowCostOffers: false, allowDeferredRewards: false,
  allowPromotionStacking: true, complementaryProductGroups: [['nasi','teh']], customerTrackingAvailable: null,
  genuineTimeLimitConfirmed: null, genuineReferencePriceConfirmed: null, additionalVariableCostsSen: 0, preferredLanguage: 'ms',
};
const allCandidates = (result: ReturnType<typeof generateRecommendations>) => [...result.candidates, ...result.excluded];

describe('typed three-state rules', () => {
  it('evaluates supported comparisons and unknown values', () => {
    expect(evaluateCondition({ field: 'activeProductCount', operator: 'greater_than_or_equal', value: 2 }, { activeProductCount: 3 })).toBe('matched');
    expect(evaluateCondition({ field: 'knownStock', operator: 'equals', value: true }, { knownStock: null })).toBe('unknown');
    expect(evaluateCondition({ field: 'knownStock', operator: 'is_unknown' }, { knownStock: null })).toBe('matched');
    expect(evaluateCondition({ field: 'knownStock', operator: 'exists' }, { knownStock: null })).toBe('not_matched');
    expect(evaluateCondition({ field: 'productCategoryIds', operator: 'includes', value: 'food' }, { productCategoryIds: ['food','beverage'] })).toBe('matched');
  });
  it('handles nested all, any and not with unknown propagation', () => {
    const facts = { businessType: 'food', knownStock: null };
    expect(evaluateGroup({ all: [{ field: 'businessType', operator: 'equals', value: 'food' }, { field: 'knownStock', operator: 'equals', value: true }] }, facts)).toBe('unknown');
    expect(evaluateGroup({ any: [{ field: 'businessType', operator: 'equals', value: 'food' }, { field: 'knownStock', operator: 'equals', value: true }] }, facts)).toBe('matched');
    expect(evaluateGroup({ not: { field: 'knownStock', operator: 'equals', value: true } }, facts)).toBe('unknown');
  });
  it('rejects unlisted fields and incompatible operators', () => {
    expect(() => evaluateCondition({ field: 'constructor', operator: 'equals', value: 'x' }, {})).toThrow('INVALID_RULE_CONDITION');
    expect(() => evaluateCondition({ field: 'knownStock', operator: 'greater_than', value: true }, { knownStock: true })).toThrow('INVALID_RULE_OPERATOR');
    expect(() => evaluateCondition({ field: 'businessType', operator: 'equals', value: 'unknown-category' }, { businessType: 'food' })).toThrow('INVALID_RULE_VALUE');
  });
  it('traces pending rules without treating them as verified and skips disabled rules', () => {
    const rule = knowledge.rules[0]!;
    const traces = executeRules([rule, { ...rule, ruleId: 'RULE-999', reviewStatus: 'disabled' }], { primarySalesGoal: 'increase_average_order_value', activeProductCount: 3, complementaryProductsConfirmed: true });
    expect(traces[0]?.reviewStatus).toBe('pending_review');
    expect(traces[1]?.status).toBe('disabled');
  });
});

describe('weighted suitability', () => {
  it('validates weights and scores without inventing missing evidence', () => {
    expect(weightsSchema.safeParse({ financial: -1, objective: 25, product: 15, psychology: 10, business: 10, operational: 5, reference: 36 }).success).toBe(false);
    const score = scoreCandidate({ financial: 100, objective: 80, product: 100, psychology: null, business: 100, operational: 100, reference: null });
    expect(score.score).toBe(80);
    expect(score.coverage).toBe(85);
    expect(score.dimensions.psychology.value).toBeNull();
    expect(() => scoreCandidate({ financial: 101 })).toThrow('INVALID_SCORE');
  });
});

describe('recommendation engine with canonical financial calculations', () => {
  it('validates context and never treats unknown stock as zero', () => {
    expect(recommendationContextSchema.safeParse({ ...context, targetMarginBps: -1 }).success).toBe(false);
    const output = generateRecommendations(context, products.map((item) => ({ ...item, stockQuantity: null })), knowledge);
    expect(output.unknownInputs).toContain('stockQuantity');
    expect(allCandidates(output).some((item) => item.warnings.includes('unknown_stock'))).toBe(true);
  });
  it('deduplicates product selections and excludes archived products', () => {
    const output = generateRecommendations({ ...context, selectedProductIds: ['nasi','nasi','teh','karipap'] }, [{ ...products[0]!, status: 'archived' }, ...products.slice(1)], knowledge);
    expect(output.merchantContext.selectedProductIds).toEqual(['nasi','teh','karipap']);
    expect(output.productSnapshots.map((item) => item.id)).not.toContain('nasi');
  });
  it('calculates 650-sen bundle and qualifying gift through the shared engine', () => {
    const output = generateRecommendations(context, products, knowledge);
    const all = allCandidates(output);
    const bundle = all.find((item) => item.id === 'P01:nasi:teh:650');
    const gift = all.find((item) => item.id === 'P01+P07:nasi:teh:650:gift:karipap');
    expect(bundle?.financialResult).toMatchObject({ revenueSen: 650, contributionSen: 320, contributionMarginBps: 4923 });
    expect(gift?.financialResult).toMatchObject({ revenueSen: 650, contributionSen: 270, contributionMarginBps: 4154 });
    expect(bundle?.businessReferenceIds).toEqual([]);
    expect(bundle?.score?.dimensions.psychology.value).toBeNull();
  });
  it('excludes zero-margin BOGO despite psychology mappings', () => {
    const output = generateRecommendations(context, products, knowledge);
    const bogo = allCandidates(output).find((item) => item.id === 'P02:nasi:bogo');
    expect(bogo?.financialResult).toMatchObject({ revenueSen: 500, contributionSen: 0, contributionMarginBps: 0 });
    expect(bogo?.classification).toBe('excluded');
    expect(bogo?.exclusionReasons).toContain('below_target_margin');
  });
  it('uses the canonical quantity field and evaluates a two-unit tier', () => {
    const output = generateRecommendations(context, products, knowledge);
    const tier = allCandidates(output).find((item) => item.id === 'P06:nasi:qty2');
    expect(tier?.financialResult?.status).toBe('calculated');
    expect(tier?.financialResult?.costBreakdown?.paidProductsSen).toBe(500);
  });
  it('blocks free gifts, insufficient stock, and discount budget breaches', () => {
    const noFree = generateRecommendations({ ...context, allowFreeProducts: false }, products, knowledge);
    expect(allCandidates(noFree).find((item) => item.id === 'P07:nasi:gift:teh')?.exclusionReasons).toContain('free_products_disabled');
    const noStock = generateRecommendations(context, products.map((item) => item.id === 'nasi' ? { ...item, stockQuantity: 0 } : item), knowledge);
    expect(allCandidates(noStock).find((item) => item.id === 'P01:nasi:teh:650')?.exclusionReasons).toContain('insufficient_stock');
    const noBudget = generateRecommendations({ ...context, maximumPromotionBudgetSen: 10, promotionQuantityLimit: 1 }, products, knowledge);
    expect(allCandidates(noBudget).find((item) => item.id === 'P01:nasi:teh:650')?.exclusionReasons).toContain('promotion_budget');
    const noLimit = generateRecommendations({ ...context, maximumPromotionBudgetSen: 10 }, products, knowledge);
    expect(allCandidates(noLimit).find((item) => item.id === 'P01:nasi:teh:650')?.exclusionReasons).toContain('promotion_quantity_limit_required');
  });
  it('requests missing sales-volume and clearance stock assumptions', () => {
    const profit = generateRecommendations({ ...context, primarySalesGoal: 'increase_profit' }, products, knowledge);
    expect(allCandidates(profit).find((item) => item.id === 'P01:nasi:teh:650')?.exclusionReasons).toContain('sales_volume_assumption_required');
    const clearance = generateRecommendations({ ...context, primarySalesGoal: 'clear_inventory' }, products.map((item) => ({ ...item, stockQuantity: null })), knowledge);
    expect(allCandidates(clearance).find((item) => item.id === 'P01:nasi:teh:650')?.classification).toBe('requires_input');
  });
  it('keeps complex and deferred promotion types non-actionable without details', () => {
    const output = generateRecommendations(context, products, knowledge);
    expect(allCandidates(output).find((item) => item.id === 'P04:input')?.classification).toBe('conditional_candidate');
    expect(allCandidates(output).find((item) => item.id === 'P17:input')?.exclusionReasons).toContain('deferred_rewards_disabled');
    expect(output.candidates.every((item) => item.financialResult?.status === 'calculated')).toBe(true);
  });
  it('enforces bounded deterministic generation and valid knowledge references', () => {
    const first = generateRecommendations(context, products, knowledge, 2);
    const second = generateRecommendations(context, products, knowledge, 2);
    expect(first.boundedSearch).toBe(true);
    expect(first.evaluatedConfigurationCount).toBe(2);
    expect(first.candidates.map((item) => item.id)).toEqual(second.candidates.map((item) => item.id));
    expect(first.relevantBusinessReferences).toEqual([]);
    expect(JSON.stringify(first)).not.toMatch(/ILMU_API_KEY|JWT_SECRET|MONGODB_URI/);
  });
  it('rejects missing products, unsafe amounts, and invalid limits', () => {
    expect(() => generateRecommendations({ ...context, selectedProductIds: ['missing'] }, products, knowledge)).toThrow('PRODUCT_NOT_FOUND');
    expect(() => generateRecommendations(context, [{ ...products[0]!, unitCostSen: Number.MAX_SAFE_INTEGER }, ...products.slice(1)], knowledge)).toThrow();
    expect(() => generateRecommendations(context, products, knowledge, 201)).toThrow('INVALID_CANDIDATE_LIMIT');
  });
});
