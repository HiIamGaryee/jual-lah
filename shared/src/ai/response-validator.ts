import type { RecommendationOutput, RecommendationCandidate } from '../intelligence/recommendation-engine.js';
import type { PromotionFinancialResult } from '../financial/financial.types.js';
import { aiResponseSchema, type AiResponse } from './response.schema.js';
import type { PromptPayload } from './prompt-builder.js';

export interface ValidatedAiRecommendation { narrative: AiResponse['recommendations'][number]; candidate: RecommendationCandidate; currentFinancialResult: PromotionFinancialResult }
export interface ValidatedAiResponse { summary: string; recommendations: ValidatedAiRecommendation[]; generalWarnings: string[]; missingInformation: string[] }
const bytes = (text: string) => new TextEncoder().encode(text).length;
const moneyClaims = (text: string) => [...text.matchAll(/RM\s*(\d+(?:\.\d{1,2})?)/gi)].map((match) => {
  const [whole, fraction = ''] = match[1]!.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
});
const unsafeCopy = (text: string, candidate: RecommendationCandidate, context: RecommendationOutput) => {
  const allowedMoney = new Set([candidate.financialResult?.revenueSen, candidate.financialResult?.customerSavingsSen].filter((value): value is number => value !== null && value !== undefined));
  if (moneyClaims(text).some((amount) => !allowedMoney.has(amount))) return true;
  if (/\b\d+(?:\.\d+)?\s*%/.test(text)) return true;
  if (/guarantee(?:d)?|pasti laris|jualan pasti|保证销量|保证成功/i.test(text)) return true;
  if (!candidate.promotionIds.some((id) => ['P02','P03','P07','P21'].includes(id)) && /\bfree\b|percuma|免费|赠送/i.test(text)) return true;
  if (context.merchantContext.genuineTimeLimitConfirmed !== true && /countdown|last chance|limited time|masa terhad|倒数|限时/i.test(text)) return true;
  if (context.merchantContext.genuineReferencePriceConfirmed !== true && /was\s*RM|harga asal\s*RM|原价\s*RM/i.test(text)) return true;
  if (/<[^>]+>|javascript:|data:text\/html/i.test(text)) return true;
  return false;
};
const actionable = (item: RecommendationCandidate) => ['recommended_candidate','alternative_candidate','marketing_expenditure'].includes(item.classification) && item.financialResult?.status === 'calculated';

export function validateAiResponse(raw: unknown, payload: PromptPayload, original: RecommendationOutput, current: RecommendationOutput): ValidatedAiResponse {
  if (typeof raw === 'string' && bytes(raw) > 32_000) throw new Error('AI_RESPONSE_TOO_LARGE');
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw); } catch { throw new Error('AI_RESPONSE_INVALID_JSON'); }
  }
  const response = aiResponseSchema.parse(parsed);
  if (bytes(JSON.stringify(response)) > 32_000) throw new Error('AI_RESPONSE_TOO_LARGE');
  if (original.datasetVersion !== current.datasetVersion) throw new Error('RECOMMENDATION_STALE');
  const snapshot = (output: RecommendationOutput) => JSON.stringify(output.productSnapshots.map((product) => [product.id, product.name, product.unitCostSen, product.normalPriceSen, product.stockQuantity, product.status, product.updatedAt]));
  if (snapshot(original) !== snapshot(current)) throw new Error('RECOMMENDATION_STALE');
  const allowedCandidates = new Map([...original.candidates, ...original.excluded].filter(actionable).map((item) => [item.id, item]));
  const currentCandidates = new Map([...current.candidates, ...current.excluded].filter(actionable).map((item) => [item.id, item]));
  const seen = new Set<string>();
  const recommendations = response.recommendations.map((item) => {
    if (seen.has(item.candidateId)) throw new Error('AI_RESPONSE_DUPLICATE_CANDIDATE');
    seen.add(item.candidateId);
    if (!payload.candidateIds.includes(item.candidateId)) throw new Error('AI_RESPONSE_UNKNOWN_CANDIDATE');
    const candidate = allowedCandidates.get(item.candidateId);
    const fresh = currentCandidates.get(item.candidateId);
    if (!candidate || !fresh || !fresh.financialResult || JSON.stringify(candidate.financialResult) !== JSON.stringify(fresh.financialResult)) throw new Error('RECOMMENDATION_STALE');
    if (JSON.stringify(item.promotionIds) !== JSON.stringify(candidate.promotionIds)) throw new Error('AI_RESPONSE_PROMOTION_MISMATCH');
    if (item.psychologyIds.some((id) => !candidate.psychologyIds.includes(id) || !original.relevantPsychology.some((principle) => principle.id === id))) throw new Error('AI_RESPONSE_UNKNOWN_PSYCHOLOGY');
    if (item.referenceIds.some((id) => !candidate.businessReferenceIds.includes(id) || !original.relevantBusinessReferences.some((reference) => reference.id === id && reference.verificationStatus === 'verified'))) throw new Error('AI_RESPONSE_UNKNOWN_REFERENCE');
    if ([item.title,item.shortDescription,item.objectiveExplanation,item.customerFacingCopy,item.socialMediaCaption,item.callToAction,...item.offerConditions,...item.implementationSteps].filter((text): text is string => typeof text === 'string').some((text) => unsafeCopy(text, candidate, current))) throw new Error('AI_RESPONSE_UNSAFE_COPY');
    return { narrative: item, candidate: fresh, currentFinancialResult: fresh.financialResult };
  });
  return { summary: response.summary, recommendations, generalWarnings: response.generalWarnings, missingInformation: response.missingInformation };
}
