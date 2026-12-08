import { Utensils, CupSoda, CakeSlice, Shirt, Gem, ShoppingBasket, Sparkles, Scissors, BriefcaseBusiness, Store } from 'lucide-react';

/** Stable category IDs shared by local onboarding and business settings. */
export const BUSINESS_CATEGORIES = [
  { id: 'food', labelKey: 'food', icon: Utensils },
  { id: 'beverage', labelKey: 'beverage', icon: CupSoda },
  { id: 'bakery', labelKey: 'bakery', icon: CakeSlice },
  { id: 'clothing', labelKey: 'clothing', icon: Shirt },
  { id: 'accessories', labelKey: 'accessories', icon: Gem },
  { id: 'grocery', labelKey: 'grocery', icon: ShoppingBasket },
  { id: 'beauty', labelKey: 'beauty', icon: Sparkles },
  { id: 'handmade', labelKey: 'handmade', icon: Scissors },
  { id: 'services', labelKey: 'services', icon: BriefcaseBusiness },
  { id: 'other', labelKey: 'other', icon: Store },
] as const;

export type BusinessCategoryId = (typeof BUSINESS_CATEGORIES)[number]['id'];
