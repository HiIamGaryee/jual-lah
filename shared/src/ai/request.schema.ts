import { z } from 'zod';
import { BUSINESS_CATEGORY_IDS } from '../constants/promotion-registry.js';
import { recommendationContextSchema } from '../intelligence/recommendation-engine.js';

const sen = z.number().int().safe().min(0).max(100_000_000);
export const aiProductSnapshotSchema = z.object({
  id: z.string().min(1).max(100), name: z.string().trim().min(1).max(100), category: z.enum(BUSINESS_CATEGORY_IDS).optional(),
  unitCostSen: sen, normalPriceSen: sen, unit: z.string().min(1).max(50), stockQuantity: z.number().int().safe().min(0).nullable(),
  status: z.literal('active'), updatedAt: z.string().datetime(),
}).strict();
export const aiRequestSchema = z.object({
  schemaVersion: z.literal(1), requestId: z.string().uuid(), datasetVersion: z.string().min(1).max(100),
  engineVersion: z.literal('1.0.0'), merchantContext: recommendationContextSchema,
  productSnapshots: z.array(aiProductSnapshotSchema).min(1).max(20),
  candidateIds: z.array(z.string().min(1).max(200)).min(1).max(5),
}).strict().superRefine((request, ctx) => {
  const productIds = request.productSnapshots.map((item) => item.id);
  if (new Set(productIds).size !== productIds.length || new Set(request.candidateIds).size !== request.candidateIds.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate identifiers' });
  if (request.merchantContext.selectedProductIds.length !== productIds.length || request.merchantContext.selectedProductIds.some((id) => !productIds.includes(id))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Selected products must match snapshots' });
});
export type AiRequest = z.infer<typeof aiRequestSchema>;
