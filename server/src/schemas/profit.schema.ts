import { z } from 'zod';
import { PROMOTION_IDS } from '@jual-lah/shared';

/**
 * Zod request schemas for the financial API. Strict — unknown fields
 * rejected; monetary values are integer sen with safe limits; scenario
 * complexity is bounded.
 */

const senField = z.number().int().min(0).max(100_000_000);
const bpsField = z.number().int().min(0).max(9900);
const qtyField = z.number().int().min(0).max(1000);

const productQuantityItem = z.object({
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: qtyField,
}).strict();

const blockValues = z.record(z.string(), z.unknown());

const promotionBlock = z.object({
  blockId: z.string().min(1).max(40),
  promotionId: z.enum(PROMOTION_IDS),
  order: z.number().int().min(0).max(9).optional(),
  values: blockValues,
}).strict();

const transactionScenario = z.object({
  purchasedQuantities: z.record(z.string().regex(/^[a-f\d]{24}$/i), qtyField),
  acceptedAddOns: z.array(z.string().min(1).max(40)).max(10).optional(),
  selectedTier: z.string().min(1).max(40).optional(),
  transactionAt: z.string().datetime().optional(),
  eligibilityConfirmed: z.record(z.string().min(1).max(40), z.boolean()).optional(),
  selectedOfferBlockId: z.string().min(1).max(40).optional(),
  mixAndMatchSelections: z.record(z.string().min(1).max(40), z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(20)).optional(),
}).strict();

const additionalCosts = z.object({
  packagingSen: senField.optional(),
  deliverySen: senField.optional(),
  fixedFeeSen: senField.optional(),
  platformFeeBps: bpsField.optional(),
  otherSen: senField.optional(),
  campaignFixedExpenditureSen: senField.optional(),
}).strict();

const baseEvaluation = z.object({
  campaignName: z.string().trim().min(1).max(100),
  combinationMode: z.enum(['independent', 'combined', 'alternative']),
  promotionBlocks: z.array(promotionBlock).min(1).max(10),
  scenario: transactionScenario,
  additionalCosts: additionalCosts.default({}),
  targetMarginBps: bpsField.default(0),
  baselineTransactionCount: z.number().int().min(1).max(100000).optional(),
}).strict();

export const evaluateRequestSchema = baseEvaluation;

export const compareRequestSchema = z.object({
  scenarios: z.array(
    z.object({
      scenarioId: z.string().min(1).max(40),
      label: z.string().min(1).max(80),
      request: baseEvaluation,
    }),
  ).min(2).max(4),
}).strict();

export const simulateRequestSchema = baseEvaluation.extend({
  simulationInputs: z.object({
    transactionCount: z.number().int().min(1).max(100000),
  }).strict(),
}).strict();

/** Simulator simple mode: standalone product-level calculation. */
export const simulatorSimpleSchema = z.object({
  products: z.array(productQuantityItem).min(1).max(20),
  proposedPriceSen: senField,
  additionalCosts: additionalCosts.default({}),
  targetMarginBps: bpsField.default(0),
  baselineTransactionCount: z.number().int().min(1).max(100000).optional(),
  transactionCount: z.number().int().min(1).max(100000).optional(),
}).strict();
