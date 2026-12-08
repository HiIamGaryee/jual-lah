import { z } from 'zod';

const cache = new Map<string, unknown>();

export async function loadStaticJson<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  if (cache.has(path)) return cache.get(path) as T;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const response = await fetch(`${base}${path}`);
  if (!response.ok) throw new Error(`DATA_HTTP_${response.status}`);
  let parsed: unknown;
  try { parsed = await response.json(); } catch { throw new Error('DATA_INVALID_JSON'); }
  const result = schema.safeParse(parsed);
  if (!result.success) throw new Error('DATA_INVALID_SCHEMA');
  cache.set(path, result.data);
  return result.data;
}
