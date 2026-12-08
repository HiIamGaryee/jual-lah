import { z } from 'zod';
import { PROMOTION_IDS, type PromotionDataset } from '@jual-lah/shared';
import { evaluateTransaction, simulateCampaign, compareScenarios, type EngineInput, type ProductSnapshot, type EvaluationRequest } from '@jual-lah/shared/financial';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import type { PromotionFinancialResult, VolumeCompensation, SimulationResult, ComparisonResult } from '../types/profit.types';
import { fieldSchema } from '@/features/builder/schemas/field-value.schema';

const sen = z.number().int().safe().min(0).max(100_000_000);
const quantity = z.number().int().safe().min(0).max(1000);
const productId = z.string().uuid();
const costs = z.object({ packagingSen: sen.optional(), deliverySen: sen.optional(), fixedFeeSen: sen.optional(), platformFeeBps: z.number().int().min(0).max(9900).optional(), otherSen: sen.optional(), campaignFixedExpenditureSen: sen.optional() }).strict();
const requestSchema = z.object({
  campaignName: z.string().trim().min(1).max(100),
  combinationMode: z.enum(['independent', 'combined', 'alternative']),
  promotionBlocks: z.array(z.object({ blockId: z.string().min(1).max(40), promotionId: z.enum(PROMOTION_IDS), values: z.record(fieldSchema) })).min(1).max(10),
  scenario: z.object({ purchasedQuantities: z.record(productId, quantity), acceptedAddOns: z.array(z.string()).optional(), selectedTier: z.string().optional(), transactionAt: z.string().datetime().optional(), eligibilityConfirmed: z.record(z.boolean()).optional(), selectedOfferBlockId: z.string().optional(), mixAndMatchSelections: z.record(z.array(productId)).optional() }).strict(),
  additionalCosts: costs,
  targetMarginBps: z.number().int().min(0).max(9900),
  baselineTransactionCount: z.number().int().min(1).max(100000).optional(),
}).strict();

export type EvaluateRequestPayload = EvaluationRequest;
export interface EvaluateResponse {
  result: PromotionFinancialResult;
  volumeCompensation: VolumeCompensation | null;
  blockOutcomes: Array<{ blockId: string; promotionId: string; outcome: { status: string; reason?: string } }>;
}
export interface SimulateSimplePayload {
  products: Array<{ productId: string; quantity: number }>;
  proposedPriceSen: number;
  additionalCosts: Record<string, number | undefined>;
  targetMarginBps: number;
  baselineTransactionCount?: number;
}

async function engineInput(payload: EvaluateRequestPayload): Promise<EngineInput> {
  const request = requestSchema.parse(payload) as EvaluationRequest;
  if (request.combinationMode === 'alternative' && !request.scenario.selectedOfferBlockId) throw new Error('SELECT_ALTERNATIVE_OFFER');
  if (request.combinationMode === 'independent' && request.promotionBlocks.length > 1) throw new Error('SELECT_INDEPENDENT_OFFER');
  const library = await fetchPromotionLibrary();
  const dataset: PromotionDataset = { schemaVersion: library.meta.schemaVersion, datasetVersion: library.meta.datasetVersion, promotions: library.promotions };
  const ids = new Set(Object.keys(request.scenario.purchasedQuantities));
  for (const block of request.promotionBlocks) {
    if (!dataset.promotions.some((item) => item.id === block.promotionId && item.enabled)) throw new Error('PROMOTION_NOT_FOUND');
    for (const value of Object.values(block.values)) {
      if (!value || typeof value !== 'object') continue;
      const field = value as Record<string, unknown>;
      if (typeof field.productId === 'string') ids.add(field.productId);
      if (Array.isArray(field.productIds)) field.productIds.forEach((id) => { if (typeof id === 'string') ids.add(id); });
      if (Array.isArray(field.items)) field.items.forEach((item) => { if (item && typeof item.productId === 'string') ids.add(item.productId); });
      if (Array.isArray(field.tiers)) field.tiers.forEach((tier) => { if (tier && Array.isArray(tier.items)) tier.items.forEach((item: { productId?: unknown }) => { if (typeof item.productId === 'string') ids.add(item.productId); }); });
    }
  }
  const products = new Map<string, ProductSnapshot>();
  for (const id of ids) {
    const product = localProductsRepository.getProductFinancialSnapshot(id);
    if (product.status !== 'active') throw new Error('PRODUCT_ARCHIVED');
    products.set(id, { id, name: product.name, unitCostSen: product.costPriceSen, normalPriceSen: product.sellingPriceSen, unit: product.unit, stockQuantity: product.stockQuantity, status: product.status, updatedAt: product.updatedAt });
  }
  return { request, products, dataset };
}

export const profitService = {
  async evaluate(payload: EvaluateRequestPayload): Promise<EvaluateResponse> {
    return evaluateTransaction(await engineInput(payload));
  },
  async simulateSimple(payload: SimulateSimplePayload): Promise<EvaluateResponse> {
    const quantities: Record<string, number> = {};
    payload.products.forEach(({ productId: id, quantity: count }) => { quantities[id] = (quantities[id] ?? 0) + count; });
    return this.evaluate({ campaignName: 'Simulator', combinationMode: 'independent', promotionBlocks: [{ blockId: 'sim-1', promotionId: 'P01', values: { items: { type: 'product_quantity_list', items: payload.products }, bundlePriceSen: { type: 'currency_sen', sen: payload.proposedPriceSen } } }], scenario: { purchasedQuantities: quantities }, additionalCosts: payload.additionalCosts, targetMarginBps: payload.targetMarginBps, baselineTransactionCount: payload.baselineTransactionCount });
  },
  async simulate(payload: EvaluateRequestPayload & { simulationInputs: { transactionCount: number } }): Promise<SimulationResult> {
    const count = z.number().int().min(1).max(100000).parse(payload.simulationInputs.transactionCount);
    const request: EvaluateRequestPayload = { campaignName: payload.campaignName, combinationMode: payload.combinationMode, promotionBlocks: payload.promotionBlocks, scenario: payload.scenario, additionalCosts: payload.additionalCosts, targetMarginBps: payload.targetMarginBps, baselineTransactionCount: payload.baselineTransactionCount };
    return simulateCampaign(await engineInput(request), { transactionCount: count });
  },
  async compare(scenarios: Array<{ scenarioId: string; label: string; request: EvaluateRequestPayload }>): Promise<ComparisonResult> {
    if (scenarios.length < 2 || scenarios.length > 4) throw new Error('INVALID_SCENARIO_COUNT');
    const inputs = await Promise.all(scenarios.map(async (scenario) => ({ scenarioId: scenario.scenarioId, label: scenario.label, input: await engineInput(scenario.request) })));
    return compareScenarios(inputs);
  },
};
