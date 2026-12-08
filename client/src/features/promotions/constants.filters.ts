import { PROMOTION_CATEGORY_IDS, SALES_GOAL_IDS, BUSINESS_CATEGORY_IDS } from '@jual-lah/shared';
import type { PromotionCategoryId, SalesGoalId, BusinessCategoryId } from '@jual-lah/shared';

/** Filter label keys for promotion categories (translated via i18next). */
export const PROMOTION_CATEGORIES: ReadonlyArray<{ id: PromotionCategoryId; labelKey: string }> = [
  { id: 'bundle', labelKey: 'bundle' },
  { id: 'quantity', labelKey: 'quantity' },
  { id: 'discount', labelKey: 'discount' },
  { id: 'gift', labelKey: 'gift' },
  { id: 'time_based', labelKey: 'time_based' },
  { id: 'customer_acquisition', labelKey: 'customer_acquisition' },
  { id: 'retention', labelKey: 'retention' },
  { id: 'upgrade', labelKey: 'upgrade' },
  { id: 'seasonal', labelKey: 'seasonal' },
  { id: 'custom_selection', labelKey: 'custom_selection' },
];

export const GOAL_IDS: ReadonlyArray<{ id: SalesGoalId; labelKey: string }> = [
  { id: 'increase_sales_volume', labelKey: 'goalSellMore' },
  { id: 'increase_average_order_value', labelKey: 'goalAov' },
  { id: 'attract_new_customers', labelKey: 'goalAttract' },
  { id: 'clear_inventory', labelKey: 'goalClearStock' },
  { id: 'increase_profit', labelKey: 'goalProfit' },
  { id: 'encourage_repeat_purchase', labelKey: 'goalRepeat' },
];

export const BUSINESS_CATEGORIES: ReadonlyArray<{ id: BusinessCategoryId; labelKey: string }> = [
  'food', 'beverage', 'bakery', 'clothing', 'accessories',
  'grocery', 'beauty', 'handmade', 'services', 'other',
].map((id) => ({ id: id as BusinessCategoryId, labelKey: id }));

export { PROMOTION_CATEGORY_IDS, SALES_GOAL_IDS, BUSINESS_CATEGORY_IDS };
