import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackup, parseBackup, restoreBackup, missingBackupDraftProducts } from '../src/services/backup.service';
import { localProductsRepository as products } from '../src/features/products/repositories/local-products.repository';
import { STORAGE_KEYS, writeVersioned } from '../src/services/storage.service';
import { useWorkspaceStore } from '../src/stores/workspace.store';
import { builderDraftStore } from '../src/features/builder/hooks/useBuilderDraftStore';
import { EMPTY_DRAFT } from '../src/features/builder/types/builder.types';

const product = { name: 'Kuih', category: 'bakery' as const, costPriceSen: 100, sellingPriceSen: 200, unit: 'piece' as const, description: null, stockQuantity: null };

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  const workspace = { ...useWorkspaceStore.getState().workspace, displayName: 'Boss', businessName: 'Kedai', preferredLanguage: 'ms' as const };
  writeVersioned(STORAGE_KEYS.workspace, workspace);
  useWorkspaceStore.setState({ workspace, persistenceStatus: 'saved' });
});

describe('local JSON backup', () => {
  it('exports only validated workspace, products and preferences', () => {
    products.createProduct(product);
    const backup = createBackup();
    expect(backup).toMatchObject({ format: 'jual-lah-backup', schemaVersion: 1, products: [{ name: 'Kuih' }] });
    expect(Object.keys(backup)).toEqual(['format', 'schemaVersion', 'exportedAt', 'workspace', 'products', 'preferences', 'draft', 'savedPromotions', 'posterPreferences']);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it('rejects invalid files, versions and duplicate identifiers', () => {
    expect(() => parseBackup('{bad')).toThrow('BACKUP_INVALID_JSON');
    const backup = createBackup();
    expect(() => parseBackup(JSON.stringify({ ...backup, schemaVersion: 2 }))).toThrow('BACKUP_INVALID_SCHEMA');
    const saved = products.createProduct(product);
    expect(() => parseBackup(JSON.stringify({ ...createBackup(), products: [saved, saved] }))).toThrow('BACKUP_INVALID_SCHEMA');
  });

  it('restores validated data after caller confirmation and retains a recovery copy', () => {
    const original = products.createProduct(product);
    const backup = createBackup();
    products.deleteProduct(original.id);
    restoreBackup(backup);
    expect(products.readAll()).toHaveLength(1);
    expect(localStorage.getItem('jual-lah:backup-recovery:v1')).toContain('capturedAt');
  });

  it('rejects unreadable current product records before replacing anything', () => {
    const backup = createBackup();
    localStorage.setItem(STORAGE_KEYS.products, '{broken');
    expect(() => restoreBackup(backup)).toThrow('PRODUCT_DATA_INVALID');
    expect(localStorage.getItem(STORAGE_KEYS.products)).toBe('{broken');
  });

  it('accepts previous backups and identifies missing draft product references', () => {
    const backup = createBackup();
    const previousFormat = { ...backup };
    delete previousFormat.draft;
    expect(parseBackup(JSON.stringify(previousFormat)).draft).toBeUndefined();
    const withDraft = parseBackup(JSON.stringify({ ...backup, draft: { schemaVersion: 1, name: 'Promo', goal: 'increase_sales_volume', description: '', period: null, combinationMode: 'independent', blocks: [{ blockId: 'one', promotionId: 'P01', datasetVersion: 'test', values: { items: { type: 'product_quantity_list', items: [{ productId: 'missing-product', quantity: 1 }] } } }] } }));
    expect(missingBackupDraftProducts(withDraft)).toEqual(['missing-product']);
  });

  it('exports and restores the current local draft with the business data', () => {
    builderDraftStore.clear();
    builderDraftStore.set({ ...EMPTY_DRAFT, name: 'My campaign', goal: 'increase_sales_volume' });
    builderDraftStore.flush();
    const backup = createBackup();
    expect(backup.draft?.name).toBe('My campaign');
    builderDraftStore.clear();
    restoreBackup(backup);
    expect(builderDraftStore.get().name).toBe('My campaign');
  });
});
