import { aiRequestSchema, type ValidatedAiResponse } from '@jual-lah/shared/ai';
import type { RecommendationOutput } from '@jual-lah/shared/intelligence';
import { promptService } from './prompt.service';

export interface AiGenerationResult { validated: ValidatedAiResponse; usage: { inputTokens: number | null; outputTokens: number | null }; promptVersion: string }
const errorCode = (value: unknown) => value && typeof value === 'object' && 'error' in value && typeof value.error === 'string' ? value.error : 'AI_UNAVAILABLE';

export const aiService = {
  async generate(output: RecommendationOutput, signal: AbortSignal): Promise<AiGenerationResult> {
    if (!output.candidates.length) throw new Error('NO_ACTIONABLE_CANDIDATE');
    const payload = await promptService.generate(output);
    const request = aiRequestSchema.parse({
      schemaVersion: 1, requestId: crypto.randomUUID(), datasetVersion: output.datasetVersion, engineVersion: output.engineVersion,
      merchantContext: output.merchantContext, productSnapshots: output.productSnapshots, candidateIds: payload.candidateIds,
    });
    const response = await fetch('/api/recommend', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request), signal });
    let data: unknown;
    try { data = await response.json(); } catch { throw new Error('AI_INVALID_RESPONSE'); }
    if (!response.ok) throw new Error(errorCode(data));
    if (!data || typeof data !== 'object' || !('response' in data) || !('requestId' in data) || data.requestId !== request.requestId) throw new Error('AI_INVALID_RESPONSE');
    const result = data as { response: unknown; usage?: { inputTokens?: unknown; outputTokens?: unknown }; promptVersion?: unknown };
    const validated = await promptService.validateResponse(result.response, payload, output);
    if (!validated.recommendations.length) throw new Error('AI_INVALID_RESPONSE');
    return { validated, usage: {
      inputTokens: typeof result.usage?.inputTokens === 'number' ? result.usage.inputTokens : null,
      outputTokens: typeof result.usage?.outputTokens === 'number' ? result.usage.outputTokens : null,
    }, promptVersion: typeof result.promptVersion === 'string' ? result.promptVersion : payload.promptVersion };
  },
};
