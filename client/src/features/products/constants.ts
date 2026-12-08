import {
  Utensils, CupSoda, CakeSlice, Shirt, Watch, ShoppingBasket, Sparkles, Palette,
  BriefcaseBusiness, Package, type LucideIcon,
} from 'lucide-react';

/** Product categories — stable ids shared with the server schema. */
export const PRODUCT_CATEGORIES: ReadonlyArray<{
  id: string;
  labelKey: string;
  icon: LucideIcon;
}> = [
  { id: 'food', labelKey: 'food', icon: Utensils },
  { id: 'beverage', labelKey: 'beverage', icon: CupSoda },
  { id: 'bakery', labelKey: 'bakery', icon: CakeSlice },
  { id: 'clothing', labelKey: 'clothing', icon: Shirt },
  { id: 'accessories', labelKey: 'accessories', icon: Watch },
  { id: 'grocery', labelKey: 'grocery', icon: ShoppingBasket },
  { id: 'beauty', labelKey: 'beauty', icon: Sparkles },
  { id: 'handmade', labelKey: 'handmade', icon: Palette },
  { id: 'services', labelKey: 'services', icon: BriefcaseBusiness },
  { id: 'other', labelKey: 'other', icon: Package },
];

/** Product units — stable ids, translated labels. */
export const PRODUCT_UNITS: ReadonlyArray<{ id: string; labelKey: string }> = [
  { id: 'unit', labelKey: 'unit' },
  { id: 'piece', labelKey: 'piece' },
  { id: 'pack', labelKey: 'pack' },
  { id: 'set', labelKey: 'set' },
  { id: 'cup', labelKey: 'cup' },
  { id: 'bottle', labelKey: 'bottle' },
  { id: 'box', labelKey: 'box' },
  { id: 'kg', labelKey: 'kg' },
  { id: 'gram', labelKey: 'gram' },
  { id: 'litre', labelKey: 'litre' },
  { id: 'service', labelKey: 'service' },
];

/** Sort options — values match the backend query schema. */
export const PRODUCT_SORT_OPTIONS: ReadonlyArray<{ id: string; labelKey: string }> = [
  { id: 'newest', labelKey: 'sortNewest' },
  { id: 'oldest', labelKey: 'sortOldest' },
  { id: 'name_asc', labelKey: 'sortNameAsc' },
  { id: 'name_desc', labelKey: 'sortNameDesc' },
  { id: 'price_low', labelKey: 'sortPriceLow' },
  { id: 'price_high', labelKey: 'sortPriceHigh' },
  { id: 'profit_high', labelKey: 'sortProfitHigh' },
];

export function categoryIcon(id: string): LucideIcon {
  return PRODUCT_CATEGORIES.find((c) => c.id === id)?.icon ?? Package;
}
