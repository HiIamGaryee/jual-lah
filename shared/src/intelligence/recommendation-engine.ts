import { z } from 'zod';
import { BUSINESS_CATEGORY_IDS, PROMOTION_IDS, SALES_GOAL_IDS, type PromotionDataset, type PromotionDefinition } from '../constants/promotion-registry.js';
import { evaluateTransaction, PROMOTION_MODEL_SUPPORT, type EvaluationRequest, type ProductSnapshot, type PromotionFinancialResult, type EngineOutput } from '../financial/index.js';
import type { PsychologyEntry, BusinessReference, PromotionMapping, CandidateRule } from '../knowledge/index.js';
import { executeRules, type RuleFacts, type RuleTrace } from './rules.js';
import { scoreCandidate, type ScoreResult } from './scoring.js';

const sen = z.number().int().safe().min(0).max(100_000_000);
const bps = z.number().int().min(0).max(9900);
export const recommendationContextSchema = z.object({
  workspaceId: z.string().uuid(), businessType: z.enum(BUSINESS_CATEGORY_IDS).nullable(), primarySalesGoal: z.enum(SALES_GOAL_IDS),
  selectedProductIds: z.array(z.string().min(1)).max(50), targetMarginBps: bps.nullable(), minimumContributionSen: sen.nullable(),
  maximumDiscountBps: bps.nullable(), maximumPromotionBudgetSen: sen.nullable(), allowFreeProducts: z.boolean(),
  promotionQuantityLimit: z.number().int().safe().min(1).max(100_000).nullable(),
  allowBelowCostOffers: z.boolean(), allowDeferredRewards: z.boolean(), allowPromotionStacking: z.boolean(),
  complementaryProductGroups: z.array(z.array(z.string().min(1)).min(2)).max(20), customerTrackingAvailable: z.boolean().nullable(),
  genuineTimeLimitConfirmed: z.boolean().nullable(), genuineReferencePriceConfirmed: z.boolean().nullable(),
  additionalVariableCostsSen: sen, preferredLanguage: z.enum(['ms','en','zh']),
}).strict();
export type RecommendationContext = z.infer<typeof recommendationContextSchema>;
export type CandidateClass = 'recommended_candidate' | 'alternative_candidate' | 'requires_input' | 'conditional_candidate' | 'marketing_expenditure' | 'excluded' | 'unsupported';
export interface RecommendationCandidate {
  id: string; promotionIds: string[]; productIds: string[]; request: EvaluationRequest | null; classification: CandidateClass;
  financialResult: PromotionFinancialResult | null; score: ScoreResult | null; assumptions: string[]; warnings: string[];
  exclusionReasons: string[]; matchedRuleIds: string[]; psychologyIds: string[]; businessReferenceIds: string[];
}
export interface RecommendationOutput {
  schemaVersion: 1; datasetVersion: string; engineVersion: '1.0.0'; merchantContext: RecommendationContext;
  productSnapshots: ProductSnapshot[]; matchedRules: RuleTrace[]; candidates: RecommendationCandidate[]; excluded: RecommendationCandidate[];
  relevantPsychology: PsychologyEntry[]; relevantBusinessReferences: BusinessReference[]; unknownInputs: string[];
  ethicalRestrictions: string[]; boundedSearch: boolean; evaluatedConfigurationCount: number;
}
export interface KnowledgeInput { promotions: PromotionDataset; psychology: PsychologyEntry[]; mappings: PromotionMapping[]; references: BusinessReference[]; rules: CandidateRule[] }
const productSchema = z.object({ id: z.string().min(1), name: z.string().min(1), category: z.enum(BUSINESS_CATEGORY_IDS).optional(), unitCostSen: sen, normalPriceSen: sen, unit: z.string().min(1), stockQuantity: z.number().int().safe().min(0).nullable(), status: z.enum(['active','archived']), updatedAt: z.string().datetime() }).strict();
const currency = (value: number) => ({ type: 'currency_sen', sen: value });
const quantity = (value: number) => ({ type: 'integer_quantity', quantity: value });
const selection = (id: string) => ({ type: 'product_select', productId: id });
const list = (items: Array<{ productId: string; quantity: number }>) => ({ type: 'product_quantity_list', items });
const discountPrices = (normal: number) => [80, 85, 90].map((percent) => Math.round(normal * percent / 100 / 50) * 50).filter((price) => Number.isSafeInteger(price) && price > 0 && price <= 100_000_000 && price < normal);
const productPair = (products: ProductSnapshot[]) => products.slice(0, 2);
const confirmedPair = (context: RecommendationContext, ids: string[]) => context.complementaryProductGroups.some((group) => ids.every((id) => group.includes(id)));

export function generateRecommendations(raw: RecommendationContext, rawProducts: ProductSnapshot[], knowledge: KnowledgeInput, limit = 200): RecommendationOutput {
  const context = recommendationContextSchema.parse(raw);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) throw new Error('INVALID_CANDIDATE_LIMIT');
  const products = z.array(productSchema).max(1000).parse(rawProducts);
  const productMap = new Map(products.map((product) => [product.id, product]));
  if (productMap.size !== products.length) throw new Error('DUPLICATE_PRODUCT_ID');
  const selectedIds = [...new Set(context.selectedProductIds)];
  if (selectedIds.some((id) => !productMap.has(id))) throw new Error('PRODUCT_NOT_FOUND');
  const selected = selectedIds.map((id) => productMap.get(id)!).filter((product) => product.status === 'active');
  const knownStock = selected.length ? selected.every((product) => product.stockQuantity !== null) ? true : null : null;
  const margins = selected.filter((product) => product.normalPriceSen > 0).map((product) => Math.round((product.normalPriceSen - product.unitCostSen) * 10000 / product.normalPriceSen));
  const categories = [...new Set(selected.flatMap((item) => item.category ? [item.category] : []))];
  const facts: RuleFacts = { businessType: context.businessType, primarySalesGoal: context.primarySalesGoal, productCategoryIds: categories.length ? categories : null, activeProductCount: selected.length, complementaryProductsConfirmed: selected.length >= 2 ? confirmedPair(context, selected.slice(0, 2).map((item) => item.id)) : null, knownStock, productMarginBps: margins.length ? Math.min(...margins) : null, targetMarginBps: context.targetMarginBps, genuineTimeLimitConfirmed: context.genuineTimeLimitConfirmed, genuineReferencePriceConfirmed: context.genuineReferencePriceConfirmed };
  const matchedRules = executeRules(knowledge.rules, facts);
  const unknownInputs = [
    context.businessType === null ? 'businessType' : null,
    context.targetMarginBps === null ? 'targetMarginBps' : null,
    knownStock === null ? 'stockQuantity' : null,
    selected.length >= 2 && !confirmedPair(context, selected.slice(0, 2).map((item) => item.id)) ? 'complementaryProductsConfirmed' : null,
  ].filter((item): item is string => item !== null);
  const candidates: RecommendationCandidate[] = [];
  const seen = new Set<string>();
  let boundedSearch = false;
  let evaluatedConfigurationCount = 0;
  const dataset = knowledge.promotions;
  const add = (promotionIds: string[], used: ProductSnapshot[], values: Array<Record<string, unknown>>, priceTag: string, extra: { gift?: ProductSnapshot; acceptedAddOn?: boolean; assumptions?: string[]; purchasedQuantities?: Record<string, number> } = {}) => {
    const key = JSON.stringify({ promotionIds, ids: used.map((item) => item.id), values });
    if (seen.has(key)) return;
    seen.add(key);
    if (evaluatedConfigurationCount >= limit) { boundedSearch = true; return; }
    evaluatedConfigurationCount++;
    const id = `${promotionIds.join('+')}:${used.map((item) => item.id).join(':')}:${priceTag}`;
    const blocks = promotionIds.map((promotionId, index) => ({ blockId: `rec-${index + 1}`, promotionId, values: values[index]! }));
    const purchasedQuantities = extra.purchasedQuantities ?? Object.fromEntries(used.map((item) => [item.id, 1]));
    const request: EvaluationRequest = { campaignName: 'Recommendation', combinationMode: blocks.length > 1 ? 'combined' : 'independent', promotionBlocks: blocks, scenario: { purchasedQuantities, acceptedAddOns: extra.acceptedAddOn ? ['rec-1'] : undefined, eligibilityConfirmed: extra.gift ? { 'rec-2': true } : undefined }, additionalCosts: { otherSen: context.additionalVariableCostsSen }, targetMarginBps: context.targetMarginBps ?? 0 };
    const map = new Map(selected.map((item) => [item.id, item]));
    let output: EngineOutput | null = null;
    try { output = evaluateTransaction({ request, products: map, dataset }); } catch { /* Keep a structured unsupported candidate. */ }
    const financial = output?.result ?? null;
    const assumptions = extra.assumptions ?? [];
    const reasons: string[] = [];
    const warnings = financial?.warnings.map((item) => item.code) ?? [];
    if (!financial || financial.status !== 'calculated') reasons.push(financial?.status ?? 'unsupported_financial_configuration');
    const result = financial;
    if (result?.contributionSen !== null && result?.contributionSen !== undefined) {
      if (result.contributionSen < 0 && !context.allowBelowCostOffers) reasons.push('below_cost');
      if (result.contributionSen < 0 && context.allowBelowCostOffers && context.maximumPromotionBudgetSen === null) reasons.push('promotion_budget_required');
      if (result.contributionSen < 0 && context.allowBelowCostOffers && context.promotionQuantityLimit === null) reasons.push('promotion_quantity_limit_required');
      if (context.minimumContributionSen !== null && result.contributionSen < context.minimumContributionSen) reasons.push('minimum_contribution');
      if (context.targetMarginBps !== null && (result.contributionMarginBps === null || result.contributionMarginBps < context.targetMarginBps)) reasons.push('below_target_margin');
      if (context.maximumPromotionBudgetSen !== null && context.promotionQuantityLimit !== null && result.contributionSen < 0 && -result.contributionSen * context.promotionQuantityLimit > context.maximumPromotionBudgetSen) reasons.push('promotion_budget');
    }
    if (context.maximumDiscountBps !== null && result?.discountSen !== null && result?.discountSen !== undefined && result.normalMerchandiseValueSen && result.discountSen * 10000 > context.maximumDiscountBps * result.normalMerchandiseValueSen) reasons.push('maximum_discount');
    if (context.primarySalesGoal === 'increase_profit' && (result?.discountSen ?? 0) > 0) reasons.push('sales_volume_assumption_required');
    const promotionSpendSen = (result?.discountSen ?? 0) + (result?.costBreakdown?.freeProductsSen ?? 0);
    if (context.maximumPromotionBudgetSen !== null && promotionSpendSen > 0 && context.promotionQuantityLimit === null) reasons.push('promotion_quantity_limit_required');
    if (context.maximumPromotionBudgetSen !== null && context.promotionQuantityLimit !== null && promotionSpendSen * context.promotionQuantityLimit > context.maximumPromotionBudgetSen) reasons.push('promotion_budget');
    if ((promotionIds.includes('P02') || promotionIds.includes('P07')) && !context.allowFreeProducts) reasons.push('free_products_disabled');
    if (extra.gift && promotionIds.length > 1 && !context.allowPromotionStacking) reasons.push('stacking_disabled');
    for (const delivered of output?.deliveredQuantities ?? []) {
      const stock = map.get(delivered.productId)?.stockQuantity;
      if (stock !== null && stock !== undefined && delivered.quantity > stock) reasons.push('insufficient_stock');
      if (stock === null) warnings.push('unknown_stock');
    }
    if (context.primarySalesGoal === 'clear_inventory' && warnings.includes('unknown_stock')) reasons.push('stock_information_required');
    const relevantMappings = knowledge.mappings.filter((item) => promotionIds.includes(item.promotionId) && item.mappingStatus !== 'rejected');
    const psychologyIds = [...new Set(relevantMappings.map((item) => item.psychologyId))];
    const supportedPsychology = psychologyIds.filter((psyId) => relevantMappings.some((item) => item.psychologyId === psyId && item.mappingStatus === 'source_supported') && knowledge.psychology.some((item) => item.id === psyId && item.evidenceStatus === 'source_supported'));
    const references = knowledge.references.filter((item) => item.verificationStatus === 'verified' && promotionIds.includes(item.promotionId));
    const matchedRuleIds = matchedRules.filter((rule) => rule.status === 'matched' && rule.affectedPromotionIds.some((promotionId) => promotionIds.includes(promotionId))).map((rule) => rule.ruleId);
    const definition = dataset.promotions.find((item) => item.id === promotionIds[0]);
    const score = reasons.length ? null : scoreCandidate({
      financial: result?.contributionSen === null || result?.contributionSen === undefined ? null : Math.min(100, Math.max(0, 50 + (result.contributionMarginBps ?? 0) / 100)),
      objective: definition?.salesGoalIds.includes(context.primarySalesGoal) ? 100 : 25,
      product: assumptions.includes('complementarity_unconfirmed') ? 60 : 100,
      psychology: supportedPsychology.length ? 70 : null,
      business: context.businessType === null ? null : definition?.suitableBusinessTypes.includes(context.businessType) ? 100 : 40,
      operational: stockUnknown(used) ? null : promotionIds.length > 1 ? 70 : promotionIds[0] === 'P02' || promotionIds[0] === 'P07' ? 80 : 100,
      reference: references.length ? context.businessType !== null && references.some((item) => item.businessType === context.businessType) ? 70 : 30 : null,
    });
    const classification: CandidateClass = reasons.length ? reasons.some((reason) => ['requires_input','conditional','sales_volume_assumption_required','stock_information_required','promotion_budget_required','promotion_quantity_limit_required'].includes(reason)) ? 'requires_input' : 'excluded' : result?.status === 'calculated' ? result.contributionSen !== null && result.contributionSen < 0 ? 'marketing_expenditure' : 'alternative_candidate' : 'unsupported';
    candidates.push({ id, promotionIds, productIds: used.map((item) => item.id), request, classification, financialResult: financial, score, assumptions, warnings: [...new Set(warnings)], exclusionReasons: [...new Set(reasons)], matchedRuleIds, psychologyIds, businessReferenceIds: references.map((item) => item.id) });
  };
  const pair = productPair(selected);
  if (pair.length === 2) {
    const normal = pair.reduce((sum, item) => sum + item.normalPriceSen, 0);
    const pairIds = pair.map((item) => item.id);
    for (const price of discountPrices(normal)) {
      const bundle = { items: list(pairIds.map((productId) => ({ productId, quantity: 1 }))), bundlePriceSen: currency(price) };
      const assumptions = confirmedPair(context, pairIds) ? [] : ['complementarity_unconfirmed'];
      add(['P01'], pair, [bundle], String(price), { assumptions });
      if (context.allowFreeProducts && context.allowPromotionStacking) {
        const gift = selected.find((item) => !pairIds.includes(item.id));
        if (gift) add(['P01','P07'], pair, [bundle, { purchaseThresholdSen: { type: 'purchase_threshold', sen: price }, giftProduct: selection(gift.id), giftQuantity: quantity(1), giftCostSen: currency(gift.unitCostSen) }], `${price}:gift:${gift.id}`, { gift, assumptions });
      }
    }
    const base = pair[0]!; const addon = pair[1]!;
    add(['P05'], pair, [{ baseProduct: selection(base.id), addOnProduct: selection(addon.id), addOnPriceSen: currency(Math.max(addon.unitCostSen, Math.round(addon.normalPriceSen * 0.8 / 50) * 50)) }], 'addon', { acceptedAddOn: true, assumptions: confirmedPair(context, pairIds) ? [] : ['complementarity_unconfirmed'] });
    add(['P07'], [base], [{ purchaseThresholdSen: { type: 'purchase_threshold', sen: base.normalPriceSen }, giftProduct: selection(addon.id), giftQuantity: quantity(1), giftCostSen: currency(addon.unitCostSen) }], `gift:${addon.id}`, { gift: addon });
  }
  for (const product of selected.slice(0, 8)) {
    add(['P02'], [product], [{ qualifyingProduct: selection(product.id), paidUnits: quantity(1), freeUnits: quantity(1) }], 'bogo');
    add(['P06'], [product], [{ product: selection(product.id), minimumQuantity: quantity(2), tierPriceSen: currency(Math.max(1, Math.round(product.normalPriceSen * 0.9 / 50) * 50)) }], 'qty2', { purchasedQuantities: { [product.id]: 2 } });
  }
  const listed = new Set(candidates.flatMap((candidate) => candidate.promotionIds));
  for (const promotion of dataset.promotions) if (!listed.has(promotion.id) && promotion.enabled) {
    const capability = PROMOTION_MODEL_SUPPORT[promotion.id]?.supported;
    const deferred = capability === 'deferred';
    candidates.push({ id: `${promotion.id}:input`, promotionIds: [promotion.id], productIds: [], request: null, classification: deferred && !context.allowDeferredRewards ? 'excluded' : capability === 'conditional' || deferred ? 'conditional_candidate' : capability === undefined ? 'unsupported' : 'requires_input', financialResult: null, score: null, assumptions: [], warnings: [], exclusionReasons: [deferred && !context.allowDeferredRewards ? 'deferred_rewards_disabled' : 'configuration_input_required'], matchedRuleIds: [], psychologyIds: [], businessReferenceIds: [] });
  }
  const actionable = candidates.filter((candidate) => candidate.classification === 'alternative_candidate' || candidate.classification === 'marketing_expenditure').sort((a,b) => (b.score?.score ?? 0)-(a.score?.score ?? 0) || (b.score?.coverage ?? 0)-(a.score?.coverage ?? 0) || a.id.localeCompare(b.id));
  const chosen: RecommendationCandidate[] = [];
  const seenMechanisms = new Set<string>();
  for (const candidate of actionable) {
    const mechanism = candidate.promotionIds.join('+');
    if (seenMechanisms.has(mechanism)) continue;
    chosen.push(candidate); seenMechanisms.add(mechanism);
    if (chosen.length === 5) break;
  }
  for (const candidate of actionable) {
    if (chosen.length === 5) break;
    if (!chosen.some((item) => item.id === candidate.id)) chosen.push(candidate);
  }
  const preferred = chosen.map((candidate, index) => ({ ...candidate, classification: index < 3 ? 'recommended_candidate' as const : 'alternative_candidate' as const }));
  const relevantIds = new Set(preferred.flatMap((candidate) => candidate.psychologyIds));
  const referenceIds = new Set(preferred.flatMap((candidate) => candidate.businessReferenceIds));
  return { schemaVersion: 1, datasetVersion: dataset.datasetVersion, engineVersion: '1.0.0', merchantContext: { ...context, selectedProductIds: selectedIds }, productSnapshots: selected, matchedRules, candidates: preferred, excluded: candidates.filter((candidate) => !preferred.some((item) => item.id === candidate.id)), relevantPsychology: knowledge.psychology.filter((item) => relevantIds.has(item.id)), relevantBusinessReferences: knowledge.references.filter((item) => referenceIds.has(item.id)), unknownInputs, ethicalRestrictions: ['genuine_reference_price','genuine_time_limit','genuine_scarcity','disclose_conditions','no_fabricated_outcomes'], boundedSearch, evaluatedConfigurationCount };
}
function stockUnknown(products: ProductSnapshot[]): boolean { return products.some((product) => product.stockQuantity === null); }
export function validateKnowledge(input: KnowledgeInput): void {
  const ids = new Set(input.promotions.promotions.map((item: PromotionDefinition) => item.id));
  if (ids.size !== PROMOTION_IDS.length || PROMOTION_IDS.some((id) => !ids.has(id))) throw new Error('INVALID_PROMOTION_DATASET');
  const psychologyIds = new Set(input.psychology.map((item) => item.id));
  if (input.mappings.some((item) => !ids.has(item.promotionId) || !psychologyIds.has(item.psychologyId))) throw new Error('INVALID_KNOWLEDGE_MAPPING');
}
