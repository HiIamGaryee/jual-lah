import type { PromotionBlock } from '../types/builder.types';

const rewardKeys = new Set(['giftProduct', 'rewardProducts', 'sampleProduct', 'addOnProduct', 'upgradedProduct', 'complementaryProduct', 'trialProduct']);

/** Build one transaction's purchased contents without counting repeated block references twice. */
export function purchasedQuantities(blocks: PromotionBlock[], selectedTier?: string): Record<string, number> {
  const quantities: Record<string, number> = {};
  const include = (id: string, quantity: number) => {
    if (id && Number.isSafeInteger(quantity) && quantity > 0) quantities[id] = Math.max(quantities[id] ?? 0, quantity);
  };
  blocks.forEach((block) => {
    Object.entries(block.values).forEach(([key, value]) => {
      if (rewardKeys.has(key)) return;
      if (value.type === 'product_quantity_list') value.items.forEach((item) => include(item.productId, item.quantity));
      if (value.type === 'product_select' && value.productId) include(value.productId, 1);
      if (value.type === 'product_multi_select') value.productIds.forEach((id) => include(id, 1));
      if (value.type === 'package_tiers' && selectedTier) value.tiers.find((tier) => tier.label === selectedTier)?.items.forEach((item) => include(item.productId, item.quantity));
    });
  });
  return quantities;
}
