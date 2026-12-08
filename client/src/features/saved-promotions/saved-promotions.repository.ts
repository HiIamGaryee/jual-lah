import { useSyncExternalStore } from 'react';
import { STORAGE_KEYS, readVersioned, writeVersioned } from '@/services/storage.service';
import type { Product } from '@/features/products/types/product.types';
import {
  savedPromotionSchema, savedPromotionsSchema,
  type SavedPromotion, type SavedPromotionInput, type SavedPromotionStatus,
} from './saved-promotion.schema';

export class SavedPromotionError extends Error {
  constructor(readonly code: 'SAVED_NOT_FOUND' | 'SAVED_DATA_INVALID' | 'SAVED_STORAGE_UNAVAILABLE' | 'SAVED_WRITE_FAILED' | 'SAVED_INVALID' | 'READY_NOT_ALLOWED') {
    super(code);
  }
}

const changeEvent = 'jual-lah:saved-promotions-changed';
let version = 0;
const emit = () => { version += 1; window.dispatchEvent(new Event(changeEvent)); };

function read(): SavedPromotion[] {
  const result = readVersioned(STORAGE_KEYS.savedPromotions, savedPromotionsSchema);
  if (result.status === 'ok') return result.data;
  if (result.status === 'missing') return [];
  throw new SavedPromotionError(result.status === 'invalid' ? 'SAVED_DATA_INVALID' : 'SAVED_STORAGE_UNAVAILABLE');
}

function save(items: SavedPromotion[]): void {
  const validated = savedPromotionsSchema.safeParse(items);
  if (!validated.success) throw new SavedPromotionError(validated.error.issues.some((issue) => issue.message.startsWith('READY_')) ? 'READY_NOT_ALLOWED' : 'SAVED_INVALID');
  if (!writeVersioned(STORAGE_KEYS.savedPromotions, validated.data)) throw new SavedPromotionError('SAVED_WRITE_FAILED');
  emit();
}

function replaceOne(id: string, change: (current: SavedPromotion) => SavedPromotion): SavedPromotion {
  const items = read();
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) throw new SavedPromotionError('SAVED_NOT_FOUND');
  const updated = change(items[index]!);
  save(items.map((item, position) => position === index ? updated : item));
  return updated;
}

export type Freshness = 'current' | 'outdated' | 'needs_review' | 'not_calculated';
export interface FreshnessReport {
  freshness: Freshness;
  changed: Array<{ id: string; name: string; previousCostSen: number; currentCostSen: number; previousPriceSen: number; currentPriceSen: number }>;
  missing: Array<{ id: string; name: string }>;
  archived: Array<{ id: string; name: string }>;
}

/** Compares a saved snapshot with current local products; never mutates either. */
export function checkFreshness(record: SavedPromotion, products: Product[]): FreshnessReport {
  const current = new Map(products.map((product) => [product.id, product]));
  const report: FreshnessReport = { freshness: 'current', changed: [], missing: [], archived: [] };
  record.productSnapshots.forEach((snapshot) => {
    const product = current.get(snapshot.id);
    if (!product) report.missing.push({ id: snapshot.id, name: snapshot.name });
    else if (product.status === 'archived') report.archived.push({ id: snapshot.id, name: product.name });
    else if (product.costPriceSen !== snapshot.costPriceSen || product.sellingPriceSen !== snapshot.sellingPriceSen) {
      report.changed.push({ id: snapshot.id, name: product.name, previousCostSen: snapshot.costPriceSen, currentCostSen: product.costPriceSen, previousPriceSen: snapshot.sellingPriceSen, currentPriceSen: product.sellingPriceSen });
    }
  });
  record.productReferences.filter((id) => !record.productSnapshots.some((snapshot) => snapshot.id === id) && !current.has(id))
    .forEach((id) => report.missing.push({ id, name: id }));
  if (report.missing.length || report.archived.length) report.freshness = 'needs_review';
  else if (!record.financialSnapshot) report.freshness = 'not_calculated';
  else if (report.changed.length) report.freshness = 'outdated';
  return report;
}

export const SAVED_SORTS = ['updated_desc', 'created_desc', 'name_asc', 'name_desc'] as const;
export type SavedSort = (typeof SAVED_SORTS)[number];
export const SAVED_STATUS_FILTERS = ['all', 'draft', 'ready', 'archived'] as const;
export type SavedStatusFilter = (typeof SAVED_STATUS_FILTERS)[number];

export interface SavedQuery { search: string; status: SavedStatusFilter; promotionId: string | null; sort: SavedSort }

/** Pure, immutable search/filter/sort over saved records. */
export function querySavedPromotions(items: readonly SavedPromotion[], query: SavedQuery, typeNames: (id: string) => string = (id) => id): SavedPromotion[] {
  const term = query.search.trim().toLocaleLowerCase();
  const filtered = items.filter((item) =>
    (query.status === 'all' || item.status === query.status) &&
    (!query.promotionId || item.promotionBlocks.some((block) => block.promotionId === query.promotionId)) &&
    (!term || [item.campaignName, item.campaignDescription, ...item.productSnapshots.map((product) => product.name), ...item.promotionBlocks.flatMap((block) => [block.promotionId, typeNames(block.promotionId)])]
      .some((text) => text.toLocaleLowerCase().includes(term))));
  const byName = (a: SavedPromotion, b: SavedPromotion) => a.campaignName.localeCompare(b.campaignName) || a.id.localeCompare(b.id);
  return [...filtered].sort((a, b) => {
    switch (query.sort) {
      case 'created_desc': return b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
      case 'name_asc': return byName(a, b);
      case 'name_desc': return byName(b, a);
      default: return b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id);
    }
  });
}

export interface SavedPromotionSummary { total: number; active: number; draft: number; ready: number; archived: number }

export const savedPromotionsRepository = {
  getStorageStatus(): 'ready' | 'missing' | 'invalid' | 'unavailable' {
    const result = readVersioned(STORAGE_KEYS.savedPromotions, savedPromotionsSchema);
    return result.status === 'ok' ? 'ready' : result.status;
  },
  listSavedPromotions(): SavedPromotion[] { return read(); },
  getSavedPromotionById(id: string): SavedPromotion {
    const item = read().find((record) => record.id === id);
    if (!item) throw new SavedPromotionError('SAVED_NOT_FOUND');
    return item;
  },
  createSavedPromotion(input: SavedPromotionInput): SavedPromotion {
    const now = new Date().toISOString();
    const parsed = savedPromotionSchema.safeParse({ ...input, id: crypto.randomUUID(), schemaVersion: 1, createdAt: now, updatedAt: now });
    if (!parsed.success) throw new SavedPromotionError(parsed.error.issues.some((issue) => issue.message.startsWith('READY_')) ? 'READY_NOT_ALLOWED' : 'SAVED_INVALID');
    save([...read(), parsed.data]);
    return parsed.data;
  },
  updateSavedPromotion(id: string, patch: Partial<SavedPromotionInput>): SavedPromotion {
    return replaceOne(id, (current) => {
      const parsed = savedPromotionSchema.safeParse({ ...current, ...patch, id: current.id, schemaVersion: 1, createdAt: current.createdAt, updatedAt: new Date().toISOString() });
      if (!parsed.success) throw new SavedPromotionError(parsed.error.issues.some((issue) => issue.message.startsWith('READY_')) ? 'READY_NOT_ALLOWED' : 'SAVED_INVALID');
      return parsed.data;
    });
  },
  duplicateSavedPromotion(id: string, copySuffix: string, products: Product[]): SavedPromotion {
    const source = this.getSavedPromotionById(id);
    const fresh = checkFreshness(source, products).freshness === 'current';
    // createSavedPromotion assigns a new id and fresh timestamps over the copied fields.
    return this.createSavedPromotion({
      ...source, campaignName: `${source.campaignName} ${copySuffix}`.slice(0, 100),
      status: source.status === 'ready' && fresh ? 'ready' : 'draft',
    });
  },
  archiveSavedPromotion(id: string): SavedPromotion { return this.updateSavedPromotion(id, { status: 'archived' }); },
  /** Returns to ready only when the record still satisfies ready rules and products are current. */
  restoreSavedPromotion(id: string, products: Product[]): SavedPromotion {
    const record = this.getSavedPromotionById(id);
    const canBeReady = savedPromotionSchema.safeParse({ ...record, status: 'ready' }).success && checkFreshness(record, products).freshness === 'current';
    return this.updateSavedPromotion(id, { status: canBeReady ? 'ready' : 'draft' });
  },
  deleteSavedPromotion(id: string): void {
    const items = read();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) throw new SavedPromotionError('SAVED_NOT_FOUND');
    save(next);
  },
  getSavedPromotionSummary(): SavedPromotionSummary {
    const items = read();
    const count = (status: SavedPromotionStatus) => items.filter((item) => item.status === status).length;
    return { total: items.length, active: items.length - count('archived'), draft: count('draft'), ready: count('ready'), archived: count('archived') };
  },
};

export function notifySavedPromotionsChanged(): void { emit(); }

export function subscribeSavedPromotions(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEYS.savedPromotions) { version += 1; listener(); } };
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(changeEvent, listener); window.removeEventListener('storage', onStorage); };
}

export type SavedPromotionsState =
  | { status: 'ready'; items: SavedPromotion[] }
  | { status: 'error'; code: SavedPromotionError['code']; items: [] };

let cache: { version: number; state: SavedPromotionsState } | null = null;
function snapshot(): SavedPromotionsState {
  if (cache?.version === version) return cache.state;
  let state: SavedPromotionsState;
  try { state = { status: 'ready', items: read() }; }
  catch (error) { state = { status: 'error', code: error instanceof SavedPromotionError ? error.code : 'SAVED_STORAGE_UNAVAILABLE', items: [] }; }
  cache = { version, state };
  return state;
}

/** Live view of saved promotions; updates after any repository write in this tab or another. */
export function useSavedPromotions(): SavedPromotionsState {
  return useSyncExternalStore(subscribeSavedPromotions, snapshot);
}
