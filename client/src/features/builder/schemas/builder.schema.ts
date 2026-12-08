import { z } from 'zod';
import { PROMOTION_IDS, SALES_GOAL_IDS, CONFIGURATION_FIELD_TYPES } from '@jual-lah/shared';
import type { CampaignDraft, PromotionBlock } from '../types/builder.types';

/**
 * Zod validation for the campaign draft. All monetary values are integer sen;
 * negative amounts are rejected; percentages are bounded 0–99.
 */

const fieldTypes = CONFIGURATION_FIELD_TYPES as readonly string[];

const fieldValueSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('product_select'), productId: z.string().nullable() }),
  z.object({ type: z.literal('product_multi_select'), productIds: z.array(z.string()) }),
  z.object({
    type: z.literal('product_quantity_list'),
    items: z.array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(1000),
      }),
    ),
  }),
  z.object({ type: z.literal('currency_sen'), sen: z.number().int().min(0).max(100_000_000).nullable() }),
  z.object({ type: z.literal('integer_quantity'), quantity: z.number().int().min(0).max(1_000_000).nullable() }),
  z.object({ type: z.literal('percentage'), percent: z.number().int().min(0).max(99).nullable() }),
  z.object({
    type: z.literal('date_range'),
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    type: z.literal('time_range'),
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({ type: z.literal('customer_group'), group: z.string().nullable() }),
  z.object({ type: z.literal('purchase_threshold'), sen: z.number().int().min(0).max(100_000_000).nullable() }),
  z.object({ type: z.literal('optional_text'), text: z.string().max(500) }),
  z.object({
    type: z.literal('package_tiers'),
    tiers: z
      .array(
        z.object({
          label: z.string().min(1).max(40),
          priceSen: z.number().int().min(1).max(100_000_000),
          items: z.array(
            z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(1000) }),
          ).min(1),
        }),
      )
      .min(1),
  }),
]);

const promotionBlockSchema = z.object({
  blockId: z.string().min(1),
  promotionId: z.enum(PROMOTION_IDS),
  datasetVersion: z.string().min(1),
  values: z.record(z.string(), fieldValueSchema),
});

export const campaignDraftSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string().trim().min(1, 'REQUIRED').max(100, 'TOO_LONG'),
  goal: z.enum(SALES_GOAL_IDS, { errorMap: () => ({ message: 'REQUIRED' }) }),
  description: z.string().max(500),
  period: z
    .object({ start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
    .nullable()
    .refine((p) => p === null || p.end >= p.start, { message: 'DATE_ORDER' }),
  combinationMode: z.enum(['independent', 'combined', 'alternative']),
  blocks: z.array(promotionBlockSchema).min(1, 'NO_BLOCKS').max(10, 'TOO_MANY_BLOCKS'),
});

export type ValidatedCampaignDraft = z.infer<typeof campaignDraftSchema>;

/** Validation result with machine-readable issue locations for field errors. */
export interface DraftIssue {
  path: string;
  code: string;
  blockId?: string;
}

/** Structural draft validation (shape-level; field completeness handled separately). */
export function validateDraftStructure(draft: CampaignDraft): DraftIssue[] {
  const result = campaignDraftSchema.safeParse(draft);
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    code: issue.message,
  }));
}

/**
 * Validates a block's values against its promotion's configuration fields:
 * required fields present + type-appropriate non-empty values + bounds.
 * Returns missing/invalid field keys.
 */
export function validateBlockFields(
  block: PromotionBlock,
  definition: { configurationFields: Array<{ key: string; type: string; required: boolean; minimum?: number; maximum?: number }> },
): string[] {
  const problems: string[] = [];
  for (const field of definition.configurationFields) {
    const value = block.values[field.key];
    if (!value || value.type !== field.type) {
      if (field.required) problems.push(field.key);
      continue;
    }
    // Required-field emptiness by type
    if (field.required) {
      switch (value.type) {
        case 'product_select':
          if (!value.productId) problems.push(field.key);
          break;
        case 'product_multi_select':
          if (value.productIds.length === 0) problems.push(field.key);
          break;
        case 'product_quantity_list':
          if (value.items.length === 0) problems.push(field.key);
          break;
        case 'currency_sen':
          if (value.sen === null) problems.push(field.key);
          break;
        case 'integer_quantity':
          if (value.quantity === null) problems.push(field.key);
          break;
        case 'percentage':
          if (value.percent === null) problems.push(field.key);
          break;
        case 'date_range':
        case 'time_range':
          if (!value.start || !value.end) problems.push(field.key);
          break;
        case 'customer_group':
          if (!value.group) problems.push(field.key);
          break;
        case 'purchase_threshold':
          if (value.sen === null) problems.push(field.key);
          break;
        case 'optional_text':
          // optional_text is never required-non-empty by convention
          break;
        case 'package_tiers':
          if (value.tiers.length === 0 || value.tiers.some((tier) => !tier.label.trim() || tier.priceSen <= 0 || tier.items.length === 0)) problems.push(field.key);
          break;
      }
    }
    // Bounds
    if (field.minimum !== undefined) {
      if (value.type === 'currency_sen' && value.sen !== null && value.sen < field.minimum) problems.push(field.key);
      if (value.type === 'integer_quantity' && value.quantity !== null && value.quantity < field.minimum) problems.push(field.key);
      if (value.type === 'percentage' && value.percent !== null && value.percent < field.minimum) problems.push(field.key);
    }
    if (field.maximum !== undefined) {
      if (value.type === 'currency_sen' && value.sen !== null && value.sen > field.maximum) problems.push(field.key);
      if (value.type === 'integer_quantity' && value.quantity !== null && value.quantity > field.maximum) problems.push(field.key);
      if (value.type === 'percentage' && value.percent !== null && value.percent > field.maximum) problems.push(field.key);
    }
  }
  return [...new Set(problems)];
}

export { fieldTypes };
