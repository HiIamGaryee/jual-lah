import { z } from 'zod';

export const STORAGE_KEYS = {
  workspace: 'jual-lah:workspace:v1',
  preferences: 'jual-lah:preferences:v1',
  products: 'jual-lah:products:v1',
  builderDraft: 'jual-lah:builder-draft:v1',
  savedPromotions: 'jual-lah:saved-promotions:v1',
  posterPreferences: 'jual-lah:poster-preferences:v1',
} as const;

export type StorageResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'missing' | 'invalid' | 'unavailable'; data: null };

export function readVersioned<T>(key: string, schema: z.ZodType<T>): StorageResult<T> {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { status: 'missing', data: null };
    const parsed = z.object({ schemaVersion: z.literal(1), updatedAt: z.string().datetime(), data: schema }).strict().safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.data !== undefined
      ? { status: 'ok', data: parsed.data.data }
      : { status: 'invalid', data: null };
  } catch (error) {
    return { status: error instanceof SyntaxError ? 'invalid' : 'unavailable', data: null };
  }
}

export function writeVersioned<T>(key: string, data: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), data }));
    return true;
  } catch {
    return false;
  }
}
