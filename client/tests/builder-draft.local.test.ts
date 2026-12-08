import { beforeEach, describe, expect, it } from 'vitest';
import { builderDraftStore } from '../src/features/builder/hooks/useBuilderDraftStore';
import { EMPTY_DRAFT } from '../src/features/builder/types/builder.types';
import { STORAGE_KEYS } from '../src/services/storage.service';

beforeEach(() => {
  builderDraftStore.clear();
  localStorage.clear();
  builderDraftStore.reload();
});

describe('versioned local builder draft', () => {
  it('persists and restores a draft after reinitialization', () => {
    builderDraftStore.set({ ...EMPTY_DRAFT, name: 'Promo Saya', goal: 'increase_sales_volume' });
    expect(builderDraftStore.flush()).toBe(true);
    builderDraftStore.reload();
    expect(builderDraftStore.get().name).toBe('Promo Saya');
    expect(builderDraftStore.getStatus()).toBe('saved');
  });

  it('preserves invalid raw data until explicit replacement', () => {
    localStorage.setItem(STORAGE_KEYS.builderDraft, '{broken');
    builderDraftStore.reload();
    expect(builderDraftStore.getStatus()).toBe('saved');
    builderDraftStore.get();
    expect(builderDraftStore.getStatus()).toBe('invalid');
    expect(() => builderDraftStore.set(EMPTY_DRAFT)).toThrow('DRAFT_DATA_INVALID');
    expect(localStorage.getItem(STORAGE_KEYS.builderDraft)).toBe('{broken');
    builderDraftStore.clear();
    expect(localStorage.getItem(STORAGE_KEYS.builderDraft)).toBeNull();
  });

  it('reports a failed write without claiming persistence', () => {
    builderDraftStore.set({ ...EMPTY_DRAFT, name: 'No storage' });
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('Quota', 'QuotaExceededError'); };
    try { expect(builderDraftStore.flush()).toBe(false); expect(builderDraftStore.getStatus()).toBe('error'); }
    finally { Storage.prototype.setItem = original; }
  });
});
