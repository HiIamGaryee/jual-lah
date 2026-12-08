import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { PROMOTION_IDS, SALES_GOAL_IDS } from '@jual-lah/shared';
import { STORAGE_KEYS, readVersioned, writeVersioned } from '@/services/storage.service';
import { EMPTY_DRAFT, type CampaignDraft } from '../types/builder.types';
import { fieldSchema } from '../schemas/field-value.schema';


export const draftSchema = z.object({
  schemaVersion: z.literal(1), name: z.string().max(100), goal: z.enum(SALES_GOAL_IDS).nullable(),
  description: z.string().max(2000), period: z.object({ start: z.string(), end: z.string() }).nullable(),
  combinationMode: z.enum(['independent', 'combined', 'alternative']),
  blocks: z.array(z.object({ blockId: z.string().min(1), promotionId: z.enum(PROMOTION_IDS), datasetVersion: z.string(), values: z.record(fieldSchema) })).max(10),
}).strict().superRefine((value, context) => {
  const ids = new Set<string>();
  value.blocks.forEach((block, index) => {
    if (ids.has(block.blockId)) context.addIssue({ code: z.ZodIssueCode.custom, path: ['blocks', index, 'blockId'], message: 'DUPLICATE_BLOCK_ID' });
    ids.add(block.blockId);
  });
});

let draft: CampaignDraft | null = null;
let status: 'saved' | 'unsaved' | 'error' | 'invalid' = 'saved';
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function restore(): CampaignDraft {
  if (draft) return draft;
  const result = readVersioned(STORAGE_KEYS.builderDraft, draftSchema);
  status = 'saved';
  if (result.status === 'invalid' || result.status === 'unavailable') status = result.status === 'invalid' ? 'invalid' : 'error';
  draft = result.status === 'ok' ? result.data as CampaignDraft : EMPTY_DRAFT;
  return draft;
}

export const builderDraftStore = {
  get: restore,
  getStatus: () => status,
  set(next: CampaignDraft | ((current: CampaignDraft) => CampaignDraft)) {
    restore();
    if (status === 'invalid') throw new Error('DRAFT_DATA_INVALID');
    const parsed = draftSchema.safeParse(typeof next === 'function' ? next(restore()) : next);
    if (!parsed.success) throw new Error('INVALID_DRAFT');
    draft = parsed.data as CampaignDraft;
    status = 'unsaved';
    emit();
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      status = writeVersioned(STORAGE_KEYS.builderDraft, draft) ? 'saved' : 'error';
      emit();
    }, 450);
  },
  flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    status = writeVersioned(STORAGE_KEYS.builderDraft, restore()) ? 'saved' : 'error';
    emit();
    return status === 'saved';
  },
  reload() { draft = null; emit(); },
  clear() {
    if (timer) clearTimeout(timer);
    timer = null;
    try { localStorage.removeItem(STORAGE_KEYS.builderDraft); } catch { throw new Error('DRAFT_STORAGE_UNAVAILABLE'); }
    draft = EMPTY_DRAFT;
    status = 'saved';
    emit();
  },
  subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
};

export function usePromotionBuilderDraft(): CampaignDraft & { setDraft: (value: CampaignDraft | ((current: CampaignDraft) => CampaignDraft)) => void } {
  const value = useSyncExternalStore(builderDraftStore.subscribe, builderDraftStore.get);
  return { ...value, setDraft: builderDraftStore.set };
}

export function useDraftStatus(): 'saved' | 'unsaved' | 'error' | 'invalid' {
  return useSyncExternalStore(builderDraftStore.subscribe, builderDraftStore.getStatus);
}
