import { z } from 'zod';
import { STORAGE_KEYS, readVersioned, writeVersioned } from '@/services/storage.service';
import type { Product, ProductQueryParams, ProductListResult, ProductSummary } from '../types/product.types';
import { PRODUCT_UNIT_IDS } from '../types/product.types';
import { BUSINESS_CATEGORY_IDS } from '@jual-lah/shared';

const sen = z.number().int().safe().min(0).max(100_000_000);
export const localProductSchema = z.object({
  id: z.string().uuid(), name: z.string().trim().min(1).max(100), category: z.enum(BUSINESS_CATEGORY_IDS),
  costPriceSen: sen, sellingPriceSen: sen, unit: z.enum(PRODUCT_UNIT_IDS),
  description: z.string().trim().max(500).nullable(),
  stockQuantity: z.number().int().safe().min(0).max(1_000_000).nullable(),
  status: z.enum(['active', 'archived']),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
}).strict();

export const localProductsSchema = z.array(localProductSchema).superRefine((items, ctx) => {
  const ids = new Set<string>();
  items.forEach((item, index) => {
    if (ids.has(item.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'id'], message: 'DUPLICATE_PRODUCT_ID' });
    ids.add(item.id);
  });
});

export class LocalProductError extends Error {
  constructor(readonly code: 'PRODUCT_NOT_FOUND' | 'PRODUCT_DATA_INVALID' | 'PRODUCT_STORAGE_UNAVAILABLE' | 'PRODUCT_SAVE_FAILED' | 'PRODUCT_INVALID') {
    super(code);
  }
}

const productEvent = 'jual-lah:products-changed';
const emit = () => window.dispatchEvent(new Event(productEvent));
export const notifyProductsChanged = emit;

function read(): Product[] {
  const result = readVersioned(STORAGE_KEYS.products, localProductsSchema);
  if (result.status === 'ok') return result.data;
  if (result.status === 'missing') return [];
  throw new LocalProductError(result.status === 'invalid' ? 'PRODUCT_DATA_INVALID' : 'PRODUCT_STORAGE_UNAVAILABLE');
}

function save(items: Product[]): void {
  const validated = localProductsSchema.safeParse(items);
  if (!validated.success) throw new LocalProductError('PRODUCT_INVALID');
  if (!writeVersioned(STORAGE_KEYS.products, validated.data)) throw new LocalProductError('PRODUCT_SAVE_FAILED');
  emit();
}

const compareName = (a: Product, b: Product) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
const newest = (a: Product, b: Product) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);

function sorted(items: Product[], sort: ProductQueryParams['sort']): Product[] {
  return [...items].sort((a, b) => {
    switch (sort) {
      case 'oldest': return -newest(a, b);
      case 'name_asc': return compareName(a, b);
      case 'name_desc': return -compareName(a, b);
      case 'price_low': return a.sellingPriceSen - b.sellingPriceSen || newest(a, b);
      case 'price_high': return b.sellingPriceSen - a.sellingPriceSen || newest(a, b);
      case 'profit_high': return (b.sellingPriceSen - b.costPriceSen) - (a.sellingPriceSen - a.costPriceSen) || newest(a, b);
      default: return newest(a, b);
    }
  });
}

export type ProductInput = Pick<Product, 'name' | 'category' | 'costPriceSen' | 'sellingPriceSen' | 'unit' | 'description' | 'stockQuantity'>;
export type ProductFinancialSnapshot = Pick<Product, 'id' | 'name' | 'costPriceSen' | 'sellingPriceSen' | 'unit' | 'stockQuantity' | 'status' | 'updatedAt'>;

export const localProductsRepository = {
  getStorageStatus(): 'missing' | 'ready' | 'invalid' | 'unavailable' {
    const result = readVersioned(STORAGE_KEYS.products, localProductsSchema);
    return result.status === 'ok' ? 'ready' : result.status;
  },
  listProducts(query: ProductQueryParams): ProductListResult {
    const page = Number.isSafeInteger(query.page) && query.page > 0 ? query.page : 1;
    const limit = Number.isSafeInteger(query.limit) && query.limit > 0 ? Math.min(query.limit, 100) : 20;
    const term = query.search?.trim().toLocaleLowerCase() ?? '';
    const filtered = read().filter((item) =>
      (query.status === 'all' || item.status === query.status) &&
      (!query.category || item.category === query.category) &&
      (!term || item.name.toLocaleLowerCase().includes(term)),
    );
    const totalPages = Math.ceil(filtered.length / limit);
    const effectivePage = totalPages ? Math.min(page, totalPages) : 1;
    return {
      items: sorted(filtered, query.sort).slice((effectivePage - 1) * limit, effectivePage * limit),
      pagination: { page: effectivePage, limit, total: filtered.length, totalPages },
    };
  },
  getProductById(id: string): Product {
    const item = read().find((product) => product.id === id);
    if (!item) throw new LocalProductError('PRODUCT_NOT_FOUND');
    return item;
  },
  createProduct(input: ProductInput): Product {
    const now = new Date().toISOString();
    const item = localProductSchema.parse({ ...input, id: crypto.randomUUID(), status: 'active', createdAt: now, updatedAt: now });
    save([...read(), item]);
    return item;
  },
  updateProduct(id: string, patch: Partial<ProductInput> & { status?: Product['status'] }): Product {
    const items = read();
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) throw new LocalProductError('PRODUCT_NOT_FOUND');
    const current = items[index]!;
    const updated = localProductSchema.safeParse({ ...current, ...patch, id: current.id, createdAt: current.createdAt, updatedAt: new Date().toISOString() });
    if (!updated.success) throw new LocalProductError('PRODUCT_INVALID');
    const next = [...items];
    next[index] = updated.data;
    save(next);
    return updated.data;
  },
  deleteProduct(id: string): void {
    const items = read();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) throw new LocalProductError('PRODUCT_NOT_FOUND');
    save(next);
  },
  archiveProduct(id: string): Product { return this.updateProduct(id, { status: 'archived' }); },
  restoreProduct(id: string): Product { return this.updateProduct(id, { status: 'active' }); },
  getProductSummary(): ProductSummary {
    const items = read();
    const active = items.filter((item) => item.status === 'active');
    return { totalActive: active.length, totalArchived: items.length - active.length, totalSaved: items.length, categoriesUsed: new Set(active.map((item) => item.category)).size };
  },
  getActiveProducts(): Product[] { return read().filter((item) => item.status === 'active'); },
  getProductsByIds(ids: string[]): Product[] { const selected = new Set(ids); return read().filter((item) => selected.has(item.id)); },
  getProductFinancialSnapshot(id: string): ProductFinancialSnapshot {
    const { name, costPriceSen, sellingPriceSen, unit, stockQuantity, status, updatedAt } = this.getProductById(id);
    return { id, name, costPriceSen, sellingPriceSen, unit, stockQuantity, status, updatedAt };
  },
  readAll(): Product[] { return read(); },
  replaceAll(items: Product[]): void { save(items); },
};

export function subscribeProducts(listener: () => void): () => void {
  const onLocal = () => listener();
  const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEYS.products) listener(); };
  window.addEventListener(productEvent, onLocal);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(productEvent, onLocal); window.removeEventListener('storage', onStorage); };
}
