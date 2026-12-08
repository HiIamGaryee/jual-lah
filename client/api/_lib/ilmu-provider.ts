export interface ProviderConfig { endpoint: string; model: string; apiKey: string; timeoutMs: number; maxOutputTokens: number }
export interface ProviderResult { content: string; usage: { inputTokens: number | null; outputTokens: number | null } }

export function providerConfig(env: NodeJS.ProcessEnv): ProviderConfig {
  if (env.ILMU_API_PROTOCOL !== 'openai_chat_completions') throw new Error('PROVIDER_CONTRACT_UNCONFIRMED');
  const endpoint = env.ILMU_BASE_URL;
  if (!endpoint || !/^https:\/\//.test(endpoint)) throw new Error('PROVIDER_NOT_CONFIGURED');
  if (!env.ILMU_MODEL || !env.ILMU_API_KEY) throw new Error('PROVIDER_NOT_CONFIGURED');
  const timeoutMs = Number(env.AI_TIMEOUT_MS ?? 30000);
  const maxOutputTokens = Number(env.AI_MAX_OUTPUT_TOKENS ?? 2000);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000 || !Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 100 || maxOutputTokens > 4000) throw new Error('PROVIDER_CONFIG_INVALID');
  return { endpoint, model: env.ILMU_MODEL, apiKey: env.ILMU_API_KEY, timeoutMs, maxOutputTokens };
}

export async function requestIlmu(config: ProviderConfig, systemPrompt: string, userPrompt: string, fetcher: typeof fetch = fetch): Promise<ProviderResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetcher(config.endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({ model: config.model, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }], max_tokens: config.maxOutputTokens, temperature: 0.4 }),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('PROVIDER_AUTH');
      if (response.status === 429) throw new Error('PROVIDER_RATE_LIMIT');
      if (response.status === 402) throw new Error('PROVIDER_QUOTA');
      throw new Error(response.status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_REJECTED');
    }
    const raw = await response.text();
    if (raw.length > 64000) throw new Error('PROVIDER_RESPONSE_TOO_LARGE');
    let data: unknown;
    try { data = JSON.parse(raw); } catch { throw new Error('PROVIDER_INVALID_RESPONSE'); }
    const result = data as { choices?: Array<{ message?: { content?: unknown } }>; usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } };
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('PROVIDER_INVALID_RESPONSE');
    return { content, usage: {
      inputTokens: typeof result.usage?.prompt_tokens === 'number' ? result.usage.prompt_tokens : null,
      outputTokens: typeof result.usage?.completion_tokens === 'number' ? result.usage.completion_tokens : null,
    } };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('PROVIDER_TIMEOUT');
    if (error instanceof Error && error.message.startsWith('PROVIDER_')) throw error;
    throw new Error('PROVIDER_NETWORK');
  } finally { clearTimeout(timer); }
}
