import { aiRequestSchema, buildFullPrompt, validateAiResponse, type AiRequest } from '@jual-lah/shared/ai';
import { generateRecommendations, validateKnowledge, type KnowledgeInput } from '@jual-lah/shared/intelligence';
import type { PromotionDataset } from '@jual-lah/shared';
import { psychologyDatasetSchema, mappingsDatasetSchema, businessReferencesDatasetSchema, decisionRulesDatasetSchema } from '@jual-lah/shared/knowledge';
import { promptTemplateSchema } from '@jual-lah/shared/ai';
import promotionsJson from '../public/data/promotions.json';
import psychologyJson from '../public/data/psychology.json';
import mappingsJson from '../public/data/promotion-psychology-mappings.json';
import referencesJson from '../public/data/business-references.json';
import rulesJson from '../public/data/decision-rules.json';
import templateJson from '../public/data/prompt-templates.json';
import { providerConfig, requestIlmu } from './_lib/ilmu-provider.js';

interface ApiRequest { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiResponse { status(code: number): ApiResponse; json(value: unknown): void; setHeader(name: string, value: string): void }
type Dependencies = { env: NodeJS.ProcessEnv; fetcher: typeof fetch };
const maxRequestBytes = 64_000;
const knowledge: KnowledgeInput = {
  promotions: promotionsJson as unknown as PromotionDataset, psychology: psychologyDatasetSchema.parse(psychologyJson).records,
  mappings: mappingsDatasetSchema.parse(mappingsJson).records, references: businessReferencesDatasetSchema.parse(referencesJson).records,
  rules: decisionRulesDatasetSchema.parse(rulesJson).records,
};
const template = promptTemplateSchema.parse(templateJson);
validateKnowledge(knowledge);
const reply = (res: ApiResponse, status: number, code: string) => res.status(status).json({ error: code });
const bytes = (text: string) => new TextEncoder().encode(text).length;
const parseBody = (body: unknown): AiRequest => {
  if (typeof body === 'string') return aiRequestSchema.parse(JSON.parse(body) as unknown);
  return aiRequestSchema.parse(body);
};
const providerJson = (content: string) => {
  const trimmed = content.trim();
  return trimmed.startsWith('```') && trimmed.endsWith('```') ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '') : trimmed;
};

export function createRecommendHandler({ env, fetcher }: Dependencies) {
  return async (req: ApiRequest, res: ApiResponse): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); reply(res, 405, 'METHOD_NOT_ALLOWED'); return; }
    if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) { reply(res, 415, 'INVALID_CONTENT_TYPE'); return; }
    if (Number(req.headers['content-length'] ?? 0) > maxRequestBytes) { reply(res, 413, 'REQUEST_TOO_LARGE'); return; }
    if (env.AI_ENABLED !== 'true') { reply(res, 503, 'AI_DISABLED'); return; }
    if (env.AI_PUBLIC_GUARD_READY !== 'true') { reply(res, 503, 'AI_GUARD_NOT_READY'); return; }
    let request: AiRequest;
    try {
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!raw || bytes(raw) > maxRequestBytes) { reply(res, 413, 'REQUEST_TOO_LARGE'); return; }
      request = parseBody(req.body);
    } catch { reply(res, 400, 'INVALID_REQUEST'); return; }
    if (request.datasetVersion !== knowledge.promotions.datasetVersion) { reply(res, 409, 'DATASET_OUTDATED'); return; }
    let config;
    try { config = providerConfig(env); }
    catch { reply(res, 503, 'AI_NOT_CONFIGURED'); return; }
    try {
      const output = generateRecommendations(request.merchantContext, request.productSnapshots, knowledge);
      const payload = buildFullPrompt(output, knowledge.rules, template, undefined, request.candidateIds);
      if (!payload.candidateIds.length) { reply(res, 422, 'NO_ACTIONABLE_CANDIDATE'); return; }
      const provider = await requestIlmu(config, payload.systemPrompt, payload.userPrompt, fetcher);
      const validated = validateAiResponse(providerJson(provider.content), payload, output, output);
      if (!validated.recommendations.length) { reply(res, 502, 'AI_EMPTY_RECOMMENDATIONS'); return; }
      res.status(200).json({ schemaVersion: 1, requestId: request.requestId, response: {
        schemaVersion: 1, summary: validated.summary, recommendations: validated.recommendations.map((item) => item.narrative),
        generalWarnings: validated.generalWarnings, missingInformation: validated.missingInformation,
      }, usage: provider.usage, promptVersion: payload.promptVersion });
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (code === 'PROMPT_UNKNOWN_CANDIDATE' || code === 'PROMPT_MISSING_PRODUCT') { reply(res, 422, 'INVALID_CANDIDATE'); return; }
      if (code === 'PROVIDER_AUTH') { reply(res, 503, 'AI_NOT_CONFIGURED'); return; }
      if (code === 'PROVIDER_RATE_LIMIT' || code === 'PROVIDER_QUOTA') { reply(res, 429, 'AI_RATE_LIMITED'); return; }
      if (code === 'PROVIDER_TIMEOUT') { reply(res, 504, 'AI_TIMEOUT'); return; }
      if (code.startsWith('PROVIDER_')) { reply(res, 503, 'AI_UNAVAILABLE'); return; }
      if (code.startsWith('AI_RESPONSE_') || error instanceof Error && error.name === 'ZodError') { reply(res, 502, 'AI_INVALID_RESPONSE'); return; }
      reply(res, 422, 'INVALID_CONTEXT');
    }
  };
}

export default createRecommendHandler({ env: process.env, fetcher: fetch });
