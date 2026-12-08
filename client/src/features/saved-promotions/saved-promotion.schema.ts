import { z } from 'zod';
import { SALES_GOAL_IDS } from '@jual-lah/shared';
import { draftSchema } from '@/features/builder/hooks/useBuilderDraftStore';
import { posterSettingsSchema } from '@/features/posters/poster.schema';

const sen = z.number().int().safe().min(0).max(100_000_000);
const signedSen = z.number().int().safe().min(-100_000_000).max(100_000_000);
const blocksSchema = draftSchema.innerType().shape.blocks;

export const productSnapshotSchema = z.object({
  id: z.string().uuid(), name: z.string().min(1).max(100),
  costPriceSen: sen, sellingPriceSen: sen, status: z.enum(['active', 'archived']), updatedAt: z.string().datetime(),
}).strict();

/** Historical calculation output — never authoritative for current decisions. */
export const financialSnapshotSchema = z.object({
  engine: z.literal('shared-financial-engine'), engineVersion: z.string().min(1).max(20),
  status: z.enum(['calculated', 'conditional', 'requires_input', 'incompatible', 'unsupported', 'invalid']),
  revenueSen: sen.nullable(), normalMerchandiseValueSen: sen.nullable(), customerSavingsSen: sen.nullable(),
  totalVariableCostSen: sen.nullable(), contributionSen: signedSen.nullable(),
  contributionMarginBps: z.number().int().min(-1_000_000).max(10_000).nullable(),
  warningCodes: z.array(z.string().max(80)).max(50),
}).strict();

export const evaluationScenarioSchema = z.object({
  evaluatedBlockIds: z.array(z.string().min(1)).min(1).max(10),
  purchasedQuantities: z.record(z.string().uuid(), z.number().int().min(0).max(1000)),
  selectedOfferBlockId: z.string().optional(), selectedTier: z.string().max(40).optional(),
  acceptedAddOns: z.array(z.string()).max(10), eligibilityConfirmed: z.record(z.boolean()),
}).strict();

export const marketingCopySchema = z.object({
  title: z.string().max(120), shortDescription: z.string().max(300), customerFacingCopy: z.string().max(600),
  callToAction: z.string().max(160), offerConditions: z.array(z.string().max(200)).max(8),
}).strict();

export const SAVED_STATUSES = ['draft', 'ready', 'archived'] as const;
export const RECOMMENDATION_SOURCES = ['manual', 'rule_based', 'ai_assisted'] as const;

export const savedPromotionSchema = z.object({
  id: z.string().uuid(), schemaVersion: z.literal(1), datasetVersion: z.string().min(1).max(40),
  campaignName: z.string().trim().min(1).max(100), campaignDescription: z.string().max(2000),
  primarySalesGoal: z.enum(SALES_GOAL_IDS).nullable(), promotionBlocks: blocksSchema,
  combinationMode: z.enum(['independent', 'combined', 'alternative']),
  productReferences: z.array(z.string().uuid()).max(50), productSnapshots: z.array(productSnapshotSchema).max(50),
  campaignPeriod: z.object({ start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).nullable(),
  merchantConstraints: z.object({ targetMarginBps: z.number().int().min(0).max(9900), baselineTransactionCount: z.number().int().min(1).max(100000).nullable() }).strict(),
  evaluationScenario: evaluationScenarioSchema.nullable(),
  financialSnapshot: financialSnapshotSchema.nullable(), financialSnapshotTimestamp: z.string().datetime().nullable(),
  marketingCopy: marketingCopySchema.nullable(), recommendationSource: z.enum(RECOMMENDATION_SOURCES),
  relatedPsychologyIds: z.array(z.string().max(80)).max(30), relatedBusinessReferenceIds: z.array(z.string().max(80)).max(30),
  posterSettings: posterSettingsSchema.nullable(),
  status: z.enum(SAVED_STATUSES), createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
}).strict().superRefine((value, ctx) => {
  if (value.status !== 'ready') return;
  if (!value.primarySalesGoal || value.promotionBlocks.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['status'], message: 'READY_REQUIRES_PLAN' });
  if (value.financialSnapshot?.status !== 'calculated' || !value.financialSnapshotTimestamp || !value.evaluationScenario) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['status'], message: 'READY_REQUIRES_CALCULATION' });
});

export const savedPromotionsSchema = z.array(savedPromotionSchema).max(500).superRefine((items, ctx) => {
  const ids = new Set<string>();
  items.forEach((item, index) => {
    if (ids.has(item.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'id'], message: 'DUPLICATE_PROMOTION_ID' });
    ids.add(item.id);
  });
});

export type SavedPromotion = z.infer<typeof savedPromotionSchema>;
export type SavedPromotionStatus = SavedPromotion['status'];
export type FinancialSnapshot = z.infer<typeof financialSnapshotSchema>;
export type ProductSnapshotRecord = z.infer<typeof productSnapshotSchema>;
export type EvaluationScenario = z.infer<typeof evaluationScenarioSchema>;
export type MarketingCopy = z.infer<typeof marketingCopySchema>;
export type SavedPromotionInput = Omit<SavedPromotion, 'id' | 'schemaVersion' | 'createdAt' | 'updatedAt'>;
