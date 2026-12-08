import { z } from 'zod';

const sen = z.number().int().safe().min(0).max(100_000_000);
const quantity = z.number().int().safe().min(1).max(1000);
const pendingQuantity = z.number().int().safe().min(0).max(1000);
const productId = z.string().min(1).max(100);
const items = z.array(z.object({ productId, quantity }).strict()).max(20);
export const fieldSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('product_select'), productId: productId.nullable() }).strict(),
  z.object({ type: z.literal('product_multi_select'), productIds: z.array(productId).max(20) }).strict(),
  z.object({ type: z.literal('product_quantity_list'), items }).strict(),
  z.object({ type: z.literal('currency_sen'), sen: sen.nullable() }).strict(),
  z.object({ type: z.literal('purchase_threshold'), sen: sen.nullable() }).strict(),
  z.object({ type: z.literal('integer_quantity'), quantity: pendingQuantity.nullable() }).strict(),
  z.object({ type: z.literal('percentage'), percent: z.number().min(0).max(100).nullable() }).strict(),
  z.object({ type: z.literal('date_range'), start: z.string(), end: z.string() }).strict(),
  z.object({ type: z.literal('time_range'), start: z.string(), end: z.string() }).strict(),
  z.object({ type: z.literal('customer_group'), group: z.string().nullable() }).strict(),
  z.object({ type: z.literal('optional_text'), text: z.string().max(2000) }).strict(),
  z.object({ type: z.literal('package_tiers'), tiers: z.array(z.object({ label: z.string(), priceSen: sen, items }).strict()).max(10) }).strict(),
]);

