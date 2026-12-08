import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS, writeVersioned } from '../src/services/storage.service';
import { localProductSchema, localProductsRepository as repo } from '../src/features/products/repositories/local-products.repository';
import type { ProductQueryParams } from '../src/features/products/types/product.types';

const input = { name: 'Nasi Lemak', category: 'food' as const, costPriceSen: 300, sellingPriceSen: 700, unit: 'pack' as const, description: null, stockQuantity: 10 };
const query: ProductQueryParams = { status: 'active', sort: 'newest', page: 1, limit: 20 };
const make = (name: string, patch: Partial<typeof input> = {}) => repo.createProduct({ ...input, name, ...patch });

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe('local products repository', () => {
  it('distinguishes missing storage from a valid empty list', () => {
    expect(repo.getStorageStatus()).toBe('missing');
    expect(repo.listProducts(query).items).toEqual([]);
    expect(repo.getProductSummary()).toMatchObject({ totalActive: 0, totalArchived: 0, totalSaved: 0, categoriesUsed: 0 });
    expect(writeVersioned(STORAGE_KEYS.products, [])).toBe(true);
    expect(repo.getStorageStatus()).toBe('ready');
    expect(repo.listProducts(query).items).toEqual([]);
  });

  it('creates, restores, edits and deletes stable records', () => {
    const created = make(' Nasi Lemak ');
    expect(created.id).toMatch(/[0-9a-f-]{36}/);
    expect(created.name).toBe('Nasi Lemak');
    expect(repo.getProductById(created.id).id).toBe(created.id);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.products) ?? '{}').data[0].id).toBe(created.id);
    const updated = repo.updateProduct(created.id, { sellingPriceSen: 800, name: 'Nasi Special' });
    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.sellingPriceSen - updated.costPriceSen).toBe(500);
    expect(repo.readAll()).toHaveLength(1);
    expect(repo.archiveProduct(created.id).status).toBe('archived');
    expect(repo.listProducts(query).items).toHaveLength(0);
    expect(repo.restoreProduct(created.id).status).toBe('active');
    repo.deleteProduct(created.id);
    expect(repo.readAll()).toHaveLength(0);
    expect(() => repo.getProductById(created.id)).toThrow('PRODUCT_NOT_FOUND');
  });

  it('filters, sorts, paginates and summarizes actual products', () => {
    make('Kuih', { category: 'bakery', sellingPriceSen: 400 });
    make('Nasi Lemak');
    const last = make('Nasi Goreng', { costPriceSen: 100, sellingPriceSen: 900 });
    repo.archiveProduct(last.id);
    expect(repo.listProducts({ ...query, search: 'nAsI' }).pagination.total).toBe(1);
    expect(repo.listProducts({ ...query, category: 'bakery' }).items[0]?.name).toBe('Kuih');
    expect(repo.listProducts({ ...query, status: 'archived' }).items[0]?.id).toBe(last.id);
    expect(repo.listProducts({ ...query, status: 'all' }).pagination.total).toBe(3);
    expect(repo.listProducts({ ...query, sort: 'price_low' }).items[0]?.name).toBe('Kuih');
    expect(repo.listProducts({ ...query, status: 'all', sort: 'profit_high' }).items[0]?.id).toBe(last.id);
    expect(repo.listProducts({ ...query, limit: 1, page: 9 }).pagination).toMatchObject({ page: 2, total: 2, totalPages: 2 });
    expect(repo.getProductSummary()).toMatchObject({ totalActive: 2, totalArchived: 1, totalSaved: 3, categoriesUsed: 2 });
    expect(repo.getActiveProducts()).toHaveLength(2);
  });

  it.each([
    ['blank name', { name: '   ' }], ['negative cost', { costPriceSen: -1 }],
    ['unsafe price', { sellingPriceSen: Number.MAX_SAFE_INTEGER + 1 }],
    ['NaN', { costPriceSen: Number.NaN }], ['Infinity', { sellingPriceSen: Infinity }],
    ['invalid quantity', { stockQuantity: -1 }], ['invalid category', { category: 'unknown' }],
  ])('rejects %s', (_label, patch) => {
    expect(() => repo.createProduct({ ...input, ...patch } as typeof input)).toThrow();
    expect(repo.readAll()).toHaveLength(0);
  });

  it('rejects corrupted JSON, unsupported versions and duplicate identifiers without replacing raw data', () => {
    localStorage.setItem(STORAGE_KEYS.products, '{broken');
    expect(() => repo.readAll()).toThrow('PRODUCT_DATA_INVALID');
    expect(localStorage.getItem(STORAGE_KEYS.products)).toBe('{broken');
    localStorage.setItem(STORAGE_KEYS.products, JSON.stringify({ schemaVersion: 2, updatedAt: new Date().toISOString(), data: [] }));
    expect(() => repo.readAll()).toThrow('PRODUCT_DATA_INVALID');
    const product = localProductSchema.parse({ ...input, id: crypto.randomUUID(), status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    writeVersioned(STORAGE_KEYS.products, [product, product]);
    expect(() => repo.readAll()).toThrow('PRODUCT_DATA_INVALID');
  });

  it('reports failed writes and preserves unrelated storage keys', () => {
    localStorage.setItem('other-app:data', 'keep');
    const saved = make('First');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Quota', 'QuotaExceededError'); });
    expect(() => make('Second')).toThrow('PRODUCT_SAVE_FAILED');
    expect(repo.readAll()).toHaveLength(1);
    expect(repo.getProductById(saved.id).name).toBe('First');
    expect(localStorage.getItem('other-app:data')).toBe('keep');
  });

  it('provides an immutable financial snapshot for future engines', () => {
    const product = make('Free Sample', { costPriceSen: 0, sellingPriceSen: 0 });
    expect(repo.getProductFinancialSnapshot(product.id)).toMatchObject({ id: product.id, costPriceSen: 0, sellingPriceSen: 0, status: 'active' });
    expect(repo.getProductsByIds([product.id])).toHaveLength(1);
  });
});
