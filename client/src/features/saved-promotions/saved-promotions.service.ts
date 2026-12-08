import { z } from 'zod';
import type { PromotionFinancialResult } from '@jual-lah/shared/financial';
import { builderDraftStore, draftSchema } from '@/features/builder/hooks/useBuilderDraftStore';
import type { CampaignDraft, PromotionBlock } from '@/features/builder/types/builder.types';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { profitService } from '@/features/profit/services/profit.service';
import {
  marketingCopySchema, RECOMMENDATION_SOURCES,
  type EvaluationScenario, type FinancialSnapshot, type SavedPromotion, type SavedPromotionInput,
} from './saved-promotion.schema';
import { savedPromotionsRepository } from './saved-promotions.repository';

/** Version of @jual-lah/shared whose financial engine produced the snapshot. */
export const FINANCIAL_ENGINE_VERSION = '0.1.0';

const ORIGIN_KEY = 'jual-lah:builder-origin:v1';
const originSchema = z.object({
  savedPromotionId: z.string().uuid().nullable(), source: z.enum(RECOMMENDATION_SOURCES),
  marketingCopy: marketingCopySchema.nullable(), productIds: z.array(z.string()).max(50),
  psychologyIds: z.array(z.string().max(80)).max(30), referenceIds: z.array(z.string().max(80)).max(30),
}).strict();
export type BuilderOrigin = z.infer<typeof originSchema>;

/** Session-scoped context about where the current builder draft came from. */
export const builderOrigin = {
  get(): BuilderOrigin | null {
    try {
      const raw = sessionStorage.getItem(ORIGIN_KEY);
      const parsed = raw ? originSchema.safeParse(JSON.parse(raw)) : null;
      return parsed?.success ? parsed.data : null;
    } catch { return null; }
  },
  set(origin: BuilderOrigin): void {
    try { sessionStorage.setItem(ORIGIN_KEY, JSON.stringify(originSchema.parse(origin))); } catch { /* origin is optional context */ }
  },
  clear(): void {
    try { sessionStorage.removeItem(ORIGIN_KEY); } catch { /* nothing stored */ }
  },
};

export function blockProductIds(blocks: PromotionBlock[]): string[] {
  const ids = new Set<string>();
  blocks.forEach((block) => Object.values(block.values).forEach((value) => {
    if (value.type === 'product_select' && value.productId) ids.add(value.productId);
    if (value.type === 'product_multi_select') value.productIds.forEach((id) => ids.add(id));
    if (value.type === 'product_quantity_list') value.items.forEach((item) => ids.add(item.productId));
    if (value.type === 'package_tiers') value.tiers.forEach((tier) => tier.items.forEach((item) => ids.add(item.productId)));
  }));
  return [...ids];
}

export function toFinancialSnapshot(result: PromotionFinancialResult): FinancialSnapshot {
  return {
    engine: 'shared-financial-engine', engineVersion: FINANCIAL_ENGINE_VERSION, status: result.status,
    revenueSen: result.revenueSen, normalMerchandiseValueSen: result.normalMerchandiseValueSen,
    customerSavingsSen: result.customerSavingsSen, totalVariableCostSen: result.costBreakdown?.totalVariableCostSen ?? null,
    contributionSen: result.contributionSen, contributionMarginBps: result.contributionMarginBps,
    warningCodes: result.warnings.map((warning) => warning.code).slice(0, 50),
  };
}

function snapshotsFor(ids: string[]): SavedPromotionInput['productSnapshots'] {
  const products = localProductsRepository.getProductsByIds(ids);
  return products.map(({ id, name, costPriceSen, sellingPriceSen, status, updatedAt }) => ({ id, name, costPriceSen, sellingPriceSen, status, updatedAt }));
}

export interface EvaluationContext {
  scenario: EvaluationScenario;
  targetMarginBps: number;
  baselineTransactionCount: number | null;
  result: PromotionFinancialResult;
}

/** Builds a saved-promotion input from the builder draft and an optional calculation. */
export function buildSavedPromotionInput(draft: CampaignDraft, evaluation: EvaluationContext | null, datasetVersion: string): Omit<SavedPromotionInput, 'status' | 'campaignName' | 'campaignDescription' | 'campaignPeriod'> {
  const origin = builderOrigin.get();
  const productReferences = blockProductIds(draft.blocks);
  const originMatches = origin !== null && origin.productIds.every((id) => productReferences.includes(id));
  return {
    datasetVersion, primarySalesGoal: draft.goal, promotionBlocks: draft.blocks, combinationMode: draft.combinationMode,
    productReferences, productSnapshots: snapshotsFor(productReferences),
    merchantConstraints: { targetMarginBps: evaluation?.targetMarginBps ?? 2500, baselineTransactionCount: evaluation?.baselineTransactionCount ?? null },
    evaluationScenario: evaluation?.scenario ?? null,
    financialSnapshot: evaluation ? toFinancialSnapshot(evaluation.result) : null,
    financialSnapshotTimestamp: evaluation ? new Date().toISOString() : null,
    marketingCopy: originMatches ? origin.marketingCopy : null,
    recommendationSource: originMatches ? origin.source : 'manual',
    relatedPsychologyIds: originMatches ? origin.psychologyIds : [],
    relatedBusinessReferenceIds: originMatches ? origin.referenceIds : [],
    posterSettings: null,
  };
}

export interface RecalculationOutcome { record: SavedPromotion; previousContributionSen: number | null; currentContributionSen: number | null; status: string }

/** Re-runs the shared engine on current products; keeps the merchant's offer values unchanged. */
export async function recalculateSavedPromotion(id: string): Promise<RecalculationOutcome> {
  const record = savedPromotionsRepository.getSavedPromotionById(id);
  const scenario = record.evaluationScenario;
  if (!scenario) throw new Error('NO_SCENARIO');
  const blocks = record.promotionBlocks.filter((block) => scenario.evaluatedBlockIds.includes(block.blockId));
  if (!blocks.length) throw new Error('NO_SCENARIO');
  const response = await profitService.evaluate({
    campaignName: record.campaignName, combinationMode: record.combinationMode,
    promotionBlocks: blocks.map((block) => ({ blockId: block.blockId, promotionId: block.promotionId, values: block.values })),
    scenario: { purchasedQuantities: scenario.purchasedQuantities, transactionAt: new Date().toISOString(), selectedOfferBlockId: scenario.selectedOfferBlockId, selectedTier: scenario.selectedTier, acceptedAddOns: scenario.acceptedAddOns, eligibilityConfirmed: scenario.eligibilityConfirmed },
    additionalCosts: {}, targetMarginBps: record.merchantConstraints.targetMarginBps,
    baselineTransactionCount: record.merchantConstraints.baselineTransactionCount ?? undefined,
  });
  const snapshot = toFinancialSnapshot(response.result);
  const updated = savedPromotionsRepository.updateSavedPromotion(id, {
    financialSnapshot: snapshot, financialSnapshotTimestamp: new Date().toISOString(),
    productSnapshots: snapshotsFor(record.productReferences),
    status: record.status === 'ready' && snapshot.status !== 'calculated' ? 'draft' : record.status,
  });
  return { record: updated, previousContributionSen: record.financialSnapshot?.contributionSen ?? null, currentContributionSen: snapshot.contributionSen, status: snapshot.status };
}

/** Loads a saved promotion into the builder draft for editing (caller confirms replacement). */
export function openInBuilder(record: SavedPromotion): void {
  const draft: CampaignDraft = {
    schemaVersion: 1, name: record.campaignName, goal: record.primarySalesGoal, description: record.campaignDescription.slice(0, 2000),
    period: record.campaignPeriod, combinationMode: record.combinationMode, blocks: record.promotionBlocks as CampaignDraft['blocks'],
  };
  if (!draftSchema.safeParse(draft).success) throw new Error('INVALID_DRAFT');
  builderDraftStore.set(draft);
  if (!builderDraftStore.flush()) throw new Error('DRAFT_SAVE_FAILED');
  builderOrigin.set({
    savedPromotionId: record.id, source: record.recommendationSource, marketingCopy: record.marketingCopy,
    productIds: record.productReferences, psychologyIds: record.relatedPsychologyIds, referenceIds: record.relatedBusinessReferenceIds,
  });
}
