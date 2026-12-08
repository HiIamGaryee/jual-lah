import { z } from 'zod';

export const PRODUCT_CATEGORY_IDS = [
  'food', 'beverage', 'bakery', 'clothing', 'accessories',
  'grocery', 'beauty', 'handmade', 'services', 'other',
] as const;

export const PRODUCT_UNITS = [
  'unit', 'piece', 'pack', 'set', 'cup', 'bottle', 'box', 'kg', 'gram', 'litre', 'service',
] as const;

/** Positive integer sen (0 allowed). */
const senField = z
  .number({ invalid_type_error: 'INVALID' })
  .int('INVALID')
  .min(0, 'INVALID')
  .max(100_000_000, 'INVALID');

export const createProductSchema = z
  .object({
    name: z.string().trim().min(1, 'REQUIRED').max(100, 'TOO_LONG'),
    category: z.enum(PRODUCT_CATEGORY_IDS, { errorMap: () => ({ message: 'INVALID' }) }),
    costPriceSen: senField,
    sellingPriceSen: senField,
    unit: z.enum(PRODUCT_UNITS, { errorMap: () => ({ message: 'INVALID' }) }).default('unit'),
    description: z.string().trim().max(500, 'TOO_LONG').nullable().optional(),
    stockQuantity: z.number().int('INVALID').min(0, 'INVALID').max(1_000_000, 'INVALID').nullable().optional(),
  })
  .strict();

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(1, 'REQUIRED').max(100, 'TOO_LONG').optional(),
    category: z.enum(PRODUCT_CATEGORY_IDS, { errorMap: () => ({ message: 'INVALID' }) }).optional(),
    costPriceSen: senField.optional(),
    sellingPriceSen: senField.optional(),
    unit: z.enum(PRODUCT_UNITS, { errorMap: () => ({ message: 'INVALID' }) }).optional(),
    description: z.string().trim().max(500, 'TOO_LONG').nullable().optional(),
    stockQuantity: z.number().int('INVALID').min(0, 'INVALID').max(1_000_000, 'INVALID').nullable().optional(),
    status: z.enum(['active', 'archived']).optional(),
  })
  .strict();

export const productQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    category: z.enum(PRODUCT_CATEGORY_IDS).optional(),
    status: z.enum(['active', 'archived', 'all']).default('active'),
    sort: z
      .enum(['newest', 'oldest', 'name_asc', 'name_desc', 'price_low', 'price_high', 'profit_high'])
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strip();

export type ProductQuery = z.infer<typeof productQuerySchema>;
