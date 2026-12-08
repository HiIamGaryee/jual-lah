import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { readVersioned, writeVersioned, STORAGE_KEYS } from '../src/services/storage.service';
import { promotionDatasetSchema } from '../src/features/promotions/schemas/promotion-knowledge.schema';
import promotionData from '../public/data/promotions.json';
import { loadStaticJson } from '../src/services/json.service';
import { useWorkspaceStore } from '../src/stores/workspace.store';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('versioned local storage', () => {
  const schema = z.object({ businessName: z.string() });

  it('reports missing and restores valid data', () => {
    expect(readVersioned(STORAGE_KEYS.workspace, schema).status).toBe('missing');
    expect(writeVersioned(STORAGE_KEYS.workspace, { businessName: 'Kedai' })).toBe(true);
    expect(readVersioned(STORAGE_KEYS.workspace, schema)).toMatchObject({ status: 'ok', data: { businessName: 'Kedai' } });
  });

  it('does not silently accept invalid records', () => {
    localStorage.setItem(STORAGE_KEYS.workspace, '{broken');
    expect(readVersioned(STORAGE_KEYS.workspace, schema).status).toBe('invalid');
  });

  it('handles unavailable storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(readVersioned(STORAGE_KEYS.workspace, schema).status).toBe('unavailable');
  });

  it('reports a failed write without changing existing data', () => {
    localStorage.setItem(STORAGE_KEYS.workspace, '{"existing":true}');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); });
    expect(writeVersioned(STORAGE_KEYS.workspace, { businessName: 'Kedai' })).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toBe('{"existing":true}');
  });

  it('allows session-only changes without overwriting invalid saved data', () => {
    localStorage.setItem(STORAGE_KEYS.workspace, '{broken');
    useWorkspaceStore.setState({ persistenceStatus: 'invalid' });
    expect(useWorkspaceStore.getState().update({ businessName: 'Local only' })).toBe(false);
    expect(useWorkspaceStore.getState().workspace.businessName).toBe('Local only');
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toBe('{broken');
    expect(useWorkspaceStore.getState().persistenceStatus).toBe('invalid');
  });
});

describe('static promotion knowledge', () => {
  it('validates all 30 types and 60 illustrative examples', () => {
    const data = promotionDatasetSchema.parse(promotionData);
    expect(data.promotions.map((item) => item.id)).toEqual(Array.from({ length: 30 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`));
    expect(data.promotions.flatMap((item) => item.examples)).toHaveLength(60);
    expect(data.promotions.flatMap((item) => item.sourceReferences)).toHaveLength(0);
  });

  it('loads static JSON without an API token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => promotionData }));
    const data = await loadStaticJson('/data/promotions.json', promotionDatasetSchema);
    expect(data.promotions).toHaveLength(30);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/data/promotions.json'));
    vi.unstubAllGlobals();
  });
});
