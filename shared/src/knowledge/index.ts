import { z } from 'zod';
import { BUSINESS_CATEGORY_IDS, PROMOTION_IDS, SALES_GOAL_IDS } from '../constants/promotion-registry.js';

/** Source links render as <a href>; only http(s) is allowed (z.string().url() also accepts javascript:). */
export const httpUrl = z.string().url().refine((value) => /^https?:\/\//i.test(value), 'URL_SCHEME_NOT_ALLOWED');

export const localizedTextSchema = z.object({ ms: z.string().trim().min(1), en: z.string().trim().min(1), zh: z.string().trim().min(1) }).strict();
const id = z.string().regex(/^[A-Z]+-\d{3}$/);
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
const isoDate = z.string().refine(validDate, 'Invalid ISO date').nullable();
const sourceIds = z.array(z.string().regex(/^SRC-\d{3}$/));
const bookIds = z.array(z.string().regex(/^B\d{2}$/));
const psychologyIds = z.array(z.string().regex(/^PSY-\d{3}$/));
const promotionIds = z.array(z.enum(PROMOTION_IDS));
const businessTypes = z.array(z.enum(BUSINESS_CATEGORY_IDS));
const salesGoals = z.array(z.enum(SALES_GOAL_IDS));
const root = <T extends z.ZodTypeAny>(records: T) => z.object({ schemaVersion: z.literal(1), datasetVersion: z.string().min(1), records: z.array(records) }).strict();

export const bookSchema = z.object({
  id: z.string().regex(/^B\d{2}$/), title: z.string().trim().min(1), authors: z.array(z.string().trim().min(1)).min(1),
  edition: z.string().nullable(), publicationYear: z.number().int().min(1800).max(2100).nullable(),
  researchFocus: z.array(z.string().min(1)), sourceReferences: sourceIds,
  reviewStatus: z.enum(['metadata_only', 'partially_reviewed', 'reviewed']),
  provenance: z.literal('user_supplied'), limitation: z.string().min(1),
}).strict();
export const booksDatasetSchema = root(bookSchema);

export const sourceSchema = z.object({
  id: z.string().regex(/^SRC-\d{3}$/), title: z.string().min(1), sourceType: z.enum(['book_metadata','authorized_book_preview','author_publication','academic_paper','systematic_review','university_summary','publisher_summary','official_business_campaign','credible_secondary_source']),
  authorOrOrganization: z.string().min(1), originalUrl: httpUrl, publicationDate: isoDate, accessDate: z.string().refine(validDate, 'Invalid access date'),
  relatedBookIds: bookIds, relatedPsychologyIds: psychologyIds,
  accessStatus: z.enum(['accessible','inaccessible']), reviewStatus: z.enum(['pending_review','reviewed']),
  evidenceType: z.enum(['experimental','observational','literature_review','professional_observation','author_interpretation','commercial_documentation','secondary_commentary','metadata_only']),
  usageNotes: z.string().min(1), limitations: z.array(z.string().min(1)),
}).strict().superRefine((source, ctx) => {
  if (source.reviewStatus === 'reviewed' && source.accessStatus !== 'accessible') ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Reviewed source must be accessible' });
});
export const sourcesDatasetSchema = root(sourceSchema);

export const evidenceStatusSchema = z.enum(['pending_review','source_supported','mixed_evidence','context_dependent','insufficient_evidence','unsupported']);
export const psychologySchema = z.object({
  id: psychologyIds.element, canonicalName: z.string().min(1), localizedName: localizedTextSchema, aliases: z.array(z.string().min(1)),
  categories: z.array(z.enum(['price_perception','perceived_value','purchase_quantity','consumer_choice','customer_acquisition','customer_retention','urgency','trust','social_influence','convenience','product_trial','product_presentation','purchase_context'])).min(1),
  conceptType: z.enum(['behavioral_effect','commercial_mechanism','consumer_context','research_candidate']),
  localizedDescription: localizedTextSchema, mechanismSummary: localizedTextSchema, sourceReferences: sourceIds, bookIds,
  evidenceStatus: evidenceStatusSchema, evidenceLimitations: z.array(z.string().min(1)),
  applicablePromotionIds: promotionIds, applicableBusinessTypes: businessTypes, applicableSalesGoals: salesGoals,
  requiredMerchantInputs: z.array(z.string().min(1)), applicabilityConditions: z.array(z.string().min(1)),
  contraindications: z.array(z.string().min(1)), operationalRequirements: z.array(z.string().min(1)), riskFlags: z.array(z.string().min(1)),
  ethicalRestrictions: z.array(z.enum(['genuine_reference_price','genuine_time_limit','genuine_scarcity','real_social_evidence','disclose_conditions','disclose_mandatory_costs','no_fabricated_outcomes'])),
  localizedMerchantExplanation: localizedTextSchema, reviewedAt: isoDate,
}).strict().superRefine((item, ctx) => {
  if (item.evidenceStatus === 'source_supported' && item.sourceReferences.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Source-supported principle needs sources' });
  if (item.reviewedAt && item.sourceReferences.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Reviewed principle needs sources' });
});
export const psychologyDatasetSchema = root(psychologySchema);

export const businessReferenceSchema = z.object({
  id: z.string().regex(/^REF-\d{3}$/), brandName: z.string().min(1), country: z.string().min(2), industry: z.string().min(1), businessType: z.enum(BUSINESS_CATEGORY_IDS),
  promotionId: z.enum(PROMOTION_IDS), relatedPsychologyIds: psychologyIds, campaignTitle: z.string().min(1),
  documentedOffer: z.string().min(1), campaignStartDate: isoDate, campaignEndDate: isoDate,
  sourceReferences: sourceIds.min(1), verificationStatus: z.literal('verified'), sourceAccessDate: z.string().refine(validDate, 'Invalid source access date'),
  localizedMerchantApplication: localizedTextSchema, requiredBusinessAdaptation: z.array(z.string()),
  financialDataAvailability: z.enum(['available','partial','unavailable']), outcomeEvidenceStatus: z.enum(['documented','unavailable']), limitations: z.array(z.string()).min(1),
}).strict();
export const businessReferencesDatasetSchema = root(businessReferenceSchema);

export const promotionMappingSchema = z.object({
  promotionId: z.enum(PROMOTION_IDS), psychologyId: psychologyIds.element, rationale: localizedTextSchema,
  sourceReferences: sourceIds, applicabilityConditions: z.array(z.string()), limitations: z.array(z.string()),
  mappingStatus: z.enum(['pending_review','source_supported','rejected']), requiredFinancialChecks: z.array(z.string()).min(1),
}).strict().superRefine((item, ctx) => {
  if (item.mappingStatus === 'source_supported' && item.sourceReferences.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Source-supported mapping needs sources' });
});
export const mappingsDatasetSchema = root(promotionMappingSchema);
export const legacyAliasSchema = z.object({ legacyId: z.string().min(1), psychologyId: psychologyIds.element, mappingStatus: z.literal('pending_review') }).strict();
export const aliasesDatasetSchema = root(legacyAliasSchema);

export const localExampleSchema = z.object({
  id, businessType: z.enum(BUSINESS_CATEGORY_IDS), exampleProducts: z.array(localizedTextSchema).min(1), salesGoal: z.enum(SALES_GOAL_IDS),
  promotionId: z.enum(PROMOTION_IDS), relatedPsychologyIds: psychologyIds, illustrativeConfiguration: localizedTextSchema,
  operationalRequirements: z.array(z.string()), potentialRisks: z.array(z.string()), requiredFinancialChecks: z.array(z.string()).min(1),
  exampleStatus: z.literal('illustrative'),
}).strict();
export const localExamplesDatasetSchema = root(localExampleSchema);

export const conditionSchema = z.object({
  field: z.enum(['businessType','primarySalesGoal','productCategoryIds','activeProductCount','complementaryProductsConfirmed','knownStock','productMarginBps','targetMarginBps','genuineTimeLimitConfirmed','genuineReferencePriceConfirmed']),
  operator: z.enum(['equals','not_equals','greater_than','greater_than_or_equal','less_than','less_than_or_equal','includes','exists','is_unknown']),
  value: z.union([z.string(),z.number(),z.boolean()]).optional(),
}).strict();
type ConditionNode = z.infer<typeof conditionSchema> | ConditionGroup;
type ConditionGroup = { all?: ConditionNode[]; any?: ConditionNode[]; not?: ConditionNode };
const conditionNodeSchema: z.ZodType<ConditionNode> = z.lazy(() => z.union([conditionSchema, conditionGroupSchema]));
export const conditionGroupSchema: z.ZodType<ConditionGroup> = z.lazy(() => z.object({ all: z.array(conditionNodeSchema).optional(), any: z.array(conditionNodeSchema).optional(), not: conditionNodeSchema.optional() }).strict().refine((value) => Boolean(value.all?.length || value.any?.length || value.not), 'Empty condition group'));
export const candidateRuleSchema = z.object({
  ruleId: z.string().regex(/^RULE-\d{3}$/), ruleName: z.string().min(1), ruleCategory: z.enum(['business_context','product_context','financial_context','promotion_context','consumer_psychology','operational_context']),
  conditionGroup: conditionGroupSchema, requiredInputs: z.array(conditionSchema.shape.field), candidatePromotionIds: promotionIds.min(1),
  relatedPsychologyIds: psychologyIds, relatedSourceIds: sourceIds, businessRationale: localizedTextSchema,
  exclusionConditions: z.array(conditionSchema), requiredFinancialChecks: z.array(z.string()).min(1), operationalRequirements: z.array(z.string()),
  reviewStatus: z.enum(['pending_review','provisional','reviewed','disabled']), priorityCategory: z.enum(['safety','relevance','operational']),
}).strict().superRefine((item, ctx) => {
  if (item.reviewStatus === 'reviewed' && item.relatedSourceIds.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Reviewed rule needs sources' });
});
export const decisionRulesDatasetSchema = root(candidateRuleSchema);

export const manifestSchema = z.object({
  schemaVersion: z.literal(1), datasetVersion: z.string().min(1), generatedAt: z.string().datetime(),
  bookProfileCount: z.number().int().min(0), reviewedBookCount: z.number().int().min(0), sourceCount: z.number().int().min(0), verifiedSourceCount: z.number().int().min(0),
  psychologyEntryCount: z.number().int().min(0), reviewedPsychologyCount: z.number().int().min(0), promotionCount: z.number().int().min(0), illustrativePromotionExampleCount: z.number().int().min(0),
  verifiedBusinessReferenceCount: z.number().int().min(0), illustrativeLocalExampleCount: z.number().int().min(0), candidateRuleCount: z.number().int().min(0), reviewedRuleCount: z.number().int().min(0), pendingResearchCount: z.number().int().min(0),
  checksums: z.record(z.string().regex(/^[a-f0-9]{64}$/)), knownLimitations: z.array(z.string()),
}).strict();

export type PsychologyEntry = z.infer<typeof psychologySchema>;
export type PromotionMapping = z.infer<typeof promotionMappingSchema>;
export type LegacyAlias = z.infer<typeof legacyAliasSchema>;
export type BusinessReference = z.infer<typeof businessReferenceSchema>;
export type LocalExample = z.infer<typeof localExampleSchema>;
export type CandidateRule = z.infer<typeof candidateRuleSchema>;
