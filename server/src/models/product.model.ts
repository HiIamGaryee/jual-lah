import mongoose, { Schema } from 'mongoose';
import type { Model } from 'mongoose';

export type ProductStatus = 'active' | 'archived';

export interface ProductDoc extends mongoose.Document<string> {
  userId: mongoose.Types.ObjectId;
  name: string;
  /** Stable category identifier — never a translated label. */
  category: string;
  costPriceSen: number;
  sellingPriceSen: number;
  unit: string;
  description: string | null;
  /** Informational only — no inventory management in this step. */
  stockQuantity: number | null;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<ProductDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, required: true, enum: [
      'food', 'beverage', 'bakery', 'clothing', 'accessories',
      'grocery', 'beauty', 'handmade', 'services', 'other',
    ] },
    costPriceSen: { type: Number, required: true, min: 0, max: 100_000_000 },
    sellingPriceSen: { type: Number, required: true, min: 0, max: 100_000_000 },
    unit: { type: String, required: true, default: 'unit', enum: [
      'unit', 'piece', 'pack', 'set', 'cup', 'bottle', 'box', 'kg', 'gram', 'litre', 'service',
    ] },
    description: { type: String, default: null, maxlength: 500 },
    stockQuantity: { type: Number, default: null, min: 0, max: 1_000_000 },
    status: { type: String, required: true, default: 'active', enum: ['active', 'archived'] },
  },
  { timestamps: true },
);

productSchema.index({ userId: 1, createdAt: -1 });
productSchema.index({ userId: 1, status: 1 });
productSchema.index({ userId: 1, category: 1, status: 1 });

/** Safe serialization: no userId, no internal fields. */
export function serializeProduct(doc: ProductDoc) {
  return {
    id: String(doc._id),
    name: doc.name,
    category: doc.category,
    costPriceSen: doc.costPriceSen,
    sellingPriceSen: doc.sellingPriceSen,
    unit: doc.unit,
    description: doc.description,
    stockQuantity: doc.stockQuantity,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const Product: Model<ProductDoc> =
  (mongoose.models.Product as Model<ProductDoc>) ??
  mongoose.model<ProductDoc>('Product', productSchema);
