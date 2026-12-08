import { z } from 'zod';
import { BUSINESS_CATEGORY_IDS } from '@jual-lah/shared';
import type { ProductProfitInfo } from '../utils/product-calculations';

export type ProductCategory =
  | 'food' | 'beverage' | 'bakery' | 'clothing' | 'accessories'
  | 'grocery' | 'beauty' | 'handmade' | 'services' | 'other';

export type ProductUnit =
  | 'unit' | 'piece' | 'pack' | 'set' | 'cup' | 'bottle' | 'box' | 'kg' | 'gram' | 'litre' | 'service';

export const PRODUCT_UNIT_IDS = ['unit', 'piece', 'pack', 'set', 'cup', 'bottle', 'box', 'kg', 'gram', 'litre', 'service'] as const;

export type ProductStatus = 'active' | 'archived';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  costPriceSen: number;
  sellingPriceSen: number;
  unit: ProductUnit;
  description: string | null;
  stockQuantity: number | null;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProductPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductListResult {
  items: Product[];
  pagination: ProductPagination;
}

export interface ProductSummary {
  totalActive: number;
  totalArchived: number;
  totalSaved: number;
  categoriesUsed: number;
}

export type ProductSort =
  | 'newest' | 'oldest' | 'name_asc' | 'name_desc'
  | 'price_low' | 'price_high' | 'profit_high';

export type ProductStatusFilter = 'active' | 'archived' | 'all';

export interface ProductQueryParams {
  search?: string;
  category?: ProductCategory;
  status: ProductStatusFilter;
  sort: ProductSort;
  page: number;
  limit: number;
}

/** Client-side form input (RM decimal strings converted to sen before submission). */
export interface ProductFormValues {
  name: string;
  category: ProductCategory;
  costPrice: string;
  sellingPrice: string;
  unit: ProductUnit;
  description: string;
  stockQuantity: string;
}

const moneyInput = z.string().regex(/^\d+(\.\d{1,2})?$/, 'INVALID').refine((value) => {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return false;
  const [ringgit = '0', fraction = ''] = value.split('.');
  return BigInt(ringgit) * 100n + BigInt(fraction.padEnd(2, '0') || '0') <= 100_000_000n;
}, 'INVALID');

export const productFormSchema = z.object({
  name: z.string().trim().min(1, 'REQUIRED').max(100, 'TOO_LONG'),
  category: z.enum(BUSINESS_CATEGORY_IDS),
  costPrice: moneyInput,
  sellingPrice: moneyInput,
  unit: z.enum(PRODUCT_UNIT_IDS),
  description: z.string().max(500, 'TOO_LONG'),
  stockQuantity: z.string().regex(/^$|^\d+$/, 'INVALID').refine((value) => value === '' || Number(value) <= 1_000_000, 'INVALID'),
});

export type { ProductProfitInfo };
