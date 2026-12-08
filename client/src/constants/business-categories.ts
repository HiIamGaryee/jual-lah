/**
 * Business categories shared by onboarding, settings and future product forms.
 * IDs must match `BUSINESS_CATEGORY_IDS` in server/src/schemas/auth.schema.ts.
 */
export const BUSINESS_CATEGORIES = [
  { id: 'food', labelKey: 'food', icon: 'utensils' },
  { id: 'beverage', labelKey: 'beverage', icon: 'cup' },
  { id: 'bakery', labelKey: 'bakery', icon: 'cookie' },
  { id: 'clothing', labelKey: 'clothing', icon: 'shirt' },
  { id: 'accessories', labelKey: 'accessories', icon: 'gem' },
  { id: 'grocery', labelKey: 'grocery', icon: 'shoppingBasket' },
  { id: 'beauty', labelKey: 'beauty', icon: 'sparkles' },
  { id: 'handmade', labelKey: 'handmade', icon: 'handHeart' },
  { id: 'services', labelKey: 'services', icon: 'wrench' },
  { id: 'other', labelKey: 'other', icon: 'store' },
] as const;

export type BusinessCategoryId = (typeof BUSINESS_CATEGORIES)[number]['id'];

/** Lucide icon components per category. */
export const CATEGORY_ICONS = {
  utensils: 'Utensils',
  cup: 'CupSoda',
  cookie: 'Cookie',
  shirt: 'Shirt',
  gem: 'Gem',
  shoppingBasket: 'ShoppingBasket',
  sparkles: 'Sparkles',
  handHeart: 'HandHeart',
  wrench: 'Wrench',
  store: 'Store',
} as const;
