import type { FilterQuery, SortOrder } from 'mongoose';
import mongoose from 'mongoose';
import { Product, serializeProduct, type ProductDoc } from '../models/product.model.js';
import type { ProductQuery } from '../schemas/product.schema.js';

export class ProductError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'ProductError';
  }
}

const SORT_MAP: Record<ProductQuery['sort'], Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name_asc: { name: 1 },
  name_desc: { name: -1 },
  price_low: { sellingPriceSen: 1 },
  price_high: { sellingPriceSen: -1 },
  // profit = sellingPrice - cost; mongoose can sort on a computed aggregate.
  profit_high: { sellingPriceSen: -1, costPriceSen: 1 },
};

/** Escapes regex metacharacters so search input can never build a hostile pattern. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const isObjectId = (id: string): boolean => /^[a-f\d]{24}$/i.test(id);

export interface ProductListResult {
  items: ReturnType<typeof serializeProduct>[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * Product data access — every query is scoped to the owner's internal ID.
 * The caller must be authenticated; userId never comes from client input.
 */
export const productService = {
  async list(userId: string, query: ProductQuery): Promise<ProductListResult> {
    const filter: FilterQuery<ProductDoc> = { userId };
    if (query.status !== 'all') filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.search) {
      filter.name = { $regex: escapeRegex(query.search), $options: 'i' };
    }

    const total = await Product.countDocuments(filter);

    const items =
      query.sort === 'profit_high'
        ? await Product.aggregate([
            {
              $match: {
                ...filter,
                // Aggregate pipelines do not cast; userId must be an ObjectId.
                ...(filter.userId ? { userId: new mongoose.Types.ObjectId(filter.userId as string) } : {}),
              },
            },
            { $addFields: { profitSen: { $subtract: ['$sellingPriceSen', '$costPriceSen'] } } },
            { $sort: { profitSen: -1, createdAt: -1 } },
            { $skip: (query.page - 1) * query.limit },
            { $limit: query.limit },
          ])
        : await Product.find(filter)
            .sort(SORT_MAP[query.sort])
            .skip((query.page - 1) * query.limit)
            .limit(query.limit);

    return {
      items: items.map(serializeProduct),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getById(userId: string, productId: string): Promise<ReturnType<typeof serializeProduct>> {
    if (!isObjectId(productId)) throw new ProductError('PRODUCT_NOT_FOUND');
    const doc = await Product.findOne({ _id: productId, userId });
    if (!doc) throw new ProductError('PRODUCT_NOT_FOUND');
    return serializeProduct(doc);
  },

  async create(
    userId: string,
    input: {
      name: string;
      category: string;
      costPriceSen: number;
      sellingPriceSen: number;
      unit?: string;
      description?: string | null;
      stockQuantity?: number | null;
    },
  ): Promise<ReturnType<typeof serializeProduct>> {
    const doc = await Product.create({
      userId,
      name: input.name,
      category: input.category,
      costPriceSen: input.costPriceSen,
      sellingPriceSen: input.sellingPriceSen,
      unit: input.unit ?? 'unit',
      description: input.description ?? null,
      stockQuantity: input.stockQuantity ?? null,
      status: 'active',
    });
    return serializeProduct(doc);
  },

  async update(
    userId: string,
    productId: string,
    patch: Partial<{
      name: string;
      category: string;
      costPriceSen: number;
      sellingPriceSen: number;
      unit: string;
      description: string | null;
      stockQuantity: number | null;
      status: 'active' | 'archived';
    }>,
  ): Promise<ReturnType<typeof serializeProduct>> {
    if (!isObjectId(productId)) throw new ProductError('PRODUCT_NOT_FOUND');
    const doc = await Product.findOneAndUpdate(
      { _id: productId, userId },
      // $set with allowlisted keys only — never _id/userId/createdAt.
      { $set: patch },
      { new: true, runValidators: true },
    );
    if (!doc) throw new ProductError('PRODUCT_NOT_FOUND');
    return serializeProduct(doc);
  },

  async remove(userId: string, productId: string): Promise<boolean> {
    if (!isObjectId(productId)) throw new ProductError('PRODUCT_NOT_FOUND');
    const result = await Product.deleteOne({ _id: productId, userId });
    if (result.deletedCount === 0) throw new ProductError('PRODUCT_NOT_FOUND');
    return true;
  },

  async archive(userId: string, productId: string): Promise<ReturnType<typeof serializeProduct>> {
    return this.update(userId, productId, { status: 'archived' });
  },

  async restore(userId: string, productId: string): Promise<ReturnType<typeof serializeProduct>> {
    return this.update(userId, productId, { status: 'active' });
  },

  /** Real aggregation scoped to the owner — never from client-supplied numbers. */
  async summary(userId: string): Promise<{
    totalActive: number;
    totalArchived: number;
    totalSaved: number;
    categoriesUsed: number;
  }> {
    const [totalActive, totalArchived, distinctCategories] = await Promise.all([
      Product.countDocuments({ userId, status: 'active' }),
      Product.countDocuments({ userId, status: 'archived' }),
      Product.distinct('category', { userId, status: 'active' }),
    ]);
    return {
      totalActive,
      totalArchived,
      totalSaved: totalActive + totalArchived,
      categoriesUsed: distinctCategories.length,
    };
  },
};
