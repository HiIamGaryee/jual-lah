import { z } from 'zod';
import {
  PROMOTION_CATEGORY_IDS, SALES_GOAL_IDS, BUSINESS_CATEGORY_IDS, FINANCIAL_MODEL_IDS,
  CONFIGURATION_FIELD_TYPES, RISK_FLAG_IDS, PSYCHOLOGY_CANDIDATE_IDS, EVIDENCE_STATUS_VALUES,
  OPERATIONAL_CAPABILITIES, STACKING_POLICIES, PROMOTION_IDS,
} from '@jual-lah/shared';

/**
 * Zod validation for the canonical promotion dataset.
 * Malformed knowledge data fails loudly — entries are never silently discarded.
 */

const localizedText = z.object({
  ms: z.string().min(1),
  en: z.string().min(1),
  zh: z.string().min(1),
}).strict();

const localizedList = z.object({
  ms: z.array(z.string().min(1)).min(1),
  en: z.array(z.string().min(1)).min(1),
  zh: z.array(z.string().min(1)).min(1),
}).strict();

const exampleProduct = z.object({
  name: localizedText,
  quantity: z.number().int().min(1).max(1000),
  costSen: z.number().int().min(0).max(100_000_000),
  sellingPriceSen: z.number().int().min(0).max(100_000_000),
}).strict();

const promotionExample = z.object({
  type: z.literal('illustrative'),
  products: z.array(exampleProduct).min(1),
  promotionPriceSen: z.number().int().min(0).max(100_000_000),
  description: localizedText,
}).strict();

const configurationField = z.object({
  key: z.string().min(1).max(60).regex(/^[a-z][a-zA-Z0-9]*$/),
  type: z.enum(CONFIGURATION_FIELD_TYPES),
  labelKey: localizedText,
  required: z.boolean(),
  minimum: z.number().int().optional(),
  maximum: z.number().int().optional(),
  defaultValue: z.union([z.number(), z.string(), z.null()]).optional(),
  helperKey: localizedText.optional(),
}).strict();

const psychologyCandidate = z.object({
  candidateId: z.enum(PSYCHOLOGY_CANDIDATE_IDS),
  explanation: localizedText,
  limitation: localizedText,
  evidenceStatus: z.enum(EVIDENCE_STATUS_VALUES),
}).strict();

const promotionGuide = z.object({
  whatIsIt: localizedText,
  whenToUse: localizedList,
  howToDo: localizedList,
  cautions: localizedList,
}).strict();

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const promotionDefinition = z
  .object({
    id: z.enum(PROMOTION_IDS),
    slug: z.string().regex(slugRegex).max(60),
    enabled: z.boolean(),
    categoryIds: z.array(z.enum(PROMOTION_CATEGORY_IDS)).min(1),
    name: localizedText,
    description: localizedText,
    example: localizedText,
    salesGoalIds: z.array(z.enum(SALES_GOAL_IDS)).min(1),
    suitableBusinessTypes: z.array(z.enum(BUSINESS_CATEGORY_IDS)).min(1),
    productRequirements: z.object({
      minimumDistinctProducts: z.number().int().min(0),
      requiresKnownCost: z.boolean(),
      requiresKnownSellingPrice: z.boolean(),
      requiresKnownStock: z.boolean(),
    }).strict(),
    financialModel: z.enum(FINANCIAL_MODEL_IDS),
    configurationFields: z.array(configurationField).min(1),
    psychologyCandidates: z.array(psychologyCandidate).min(1),
    compatibility: z.object({
      stackingPolicy: z.enum(STACKING_POLICIES),
      conflictFlags: z.array(z.enum(RISK_FLAG_IDS)),
      pricingRuleType: z.string().min(1),
      eligibilityRuleType: z.enum(['none','time_window','customer_group','purchase_condition','availability','campaign']),
      affectedProductScope: z.enum(['selected_products','order','product_pool']),
    }).strict(),
    operationalRequirements: z.array(z.enum(OPERATIONAL_CAPABILITIES)),
    riskFlags: z.array(z.enum(RISK_FLAG_IDS)),
    examples: z.array(promotionExample).min(2),
    sourceReferences: z.array(z.object({
      id: z.string().min(1),
      note: localizedText,
      evidenceStatus: z.enum(EVIDENCE_STATUS_VALUES),
    }).strict()),
    merchantGuide: promotionGuide,
    searchAliases: z.array(z.string().min(1).max(40)).max(12),
  })
  .strict()
  .superRefine((def, ctx) => {
    // Unique configuration field keys within each promotion.
    const keys = new Set<string>();
    for (const field of def.configurationFields) {
      if (keys.has(field.key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Duplicate field key ${field.key}` });
      }
      keys.add(field.key);
    }
    // Minimum 2 examples per promotion (60 total across 30).
    if (def.examples.length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'At least 2 examples required' });
    }
    // Illustrative examples must never claim verified status.
    for (const ex of def.examples) {
      if (ex.type !== 'illustrative') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Examples must be illustrative' });
      }
    }
    // Illustrative examples are not verified brand cases.
    for (const ref of def.sourceReferences) {
      if (ref.evidenceStatus === 'verified') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Step 07 has no verified references' });
      }
    }
  });

export const promotionDatasetSchema = z
  .object({
    schemaVersion: z.literal(1),
    datasetVersion: z.string().min(1),
    promotions: z.array(promotionDefinition).length(30),
  })
  .strict()
  .superRefine((dataset, ctx) => {
    const ids = new Set<string>();
    const slugs = new Set<string>();
    for (const p of dataset.promotions) {
      if (ids.has(p.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Duplicate id ${p.id}` });
      if (slugs.has(p.slug)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Duplicate slug ${p.slug}` });
      ids.add(p.id);
      slugs.add(p.slug);
    }
  });

export type ValidatedPromotionDataset = z.infer<typeof promotionDatasetSchema>;
