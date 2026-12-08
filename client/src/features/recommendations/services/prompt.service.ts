import { buildFullPrompt, validateAiResponse, type PromptPayload } from '@jual-lah/shared/ai';
import type { RecommendationOutput } from '@jual-lah/shared/intelligence';
import { knowledgeService } from '@/features/knowledge/services/knowledge.service';
import { recommendationService } from './recommendation.service';

const snapshot = (output: RecommendationOutput) => JSON.stringify(output.productSnapshots);
export const promptService = {
  async generate(output: RecommendationOutput, selectedCandidateIds?: string[]): Promise<PromptPayload> {
    const current = await recommendationService.generate(output.merchantContext);
    if (snapshot(current) !== snapshot(output) || current.datasetVersion !== output.datasetVersion) throw new Error('RECOMMENDATION_STALE');
    const [template, rules] = await Promise.all([knowledgeService.getPromptTemplate(), knowledgeService.getCandidateRules()]);
    return buildFullPrompt(current, rules, template, undefined, selectedCandidateIds);
  },
  async validateResponse(raw: unknown, payload: PromptPayload, original: RecommendationOutput) {
    const current = await recommendationService.generate(original.merchantContext);
    return validateAiResponse(raw, payload, original, current);
  },
};
