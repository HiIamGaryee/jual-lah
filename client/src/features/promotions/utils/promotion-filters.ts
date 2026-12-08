import type {
  PromotionDefinition, SalesGoalId, PromotionCategoryId, BusinessCategoryId,
} from '@jual-lah/shared';

/** Library filter state (query params mirrored in the URL). */
export interface PromotionFilterState {
  search: string;
  goal: SalesGoalId | null;
  category: PromotionCategoryId | null;
  business: BusinessCategoryId | null;
}

export const DEFAULT_FILTERS: PromotionFilterState = {
  search: '',
  goal: null,
  category: null,
  business: null,
};

/**
 * Pure client-side search across all localized names, descriptions,
 * examples and aliases — case-insensitive with normalized whitespace.
 */
function matchesSearch(promotion: PromotionDefinition, rawSearch: string): boolean {
  const search = rawSearch.trim().replace(/\s+/g, ' ').toLowerCase();
  if (search.length === 0) return true;
  const haystack = [
    promotion.name.ms,
    promotion.name.en,
    promotion.name.zh,
    promotion.description.ms,
    promotion.description.en,
    promotion.description.zh,
    promotion.example.ms,
    promotion.searchAliases.join(' '),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(search);
}

/** Applies all filters together; deterministic order preserved. */
export function filterPromotions(
  promotions: PromotionDefinition[],
  filters: PromotionFilterState,
): PromotionDefinition[] {
  return promotions.filter(
    (p) =>
      matchesSearch(p, filters.search) &&
      (filters.goal === null || p.salesGoalIds.includes(filters.goal)) &&
      (filters.category === null || p.categoryIds.includes(filters.category)) &&
      (filters.business === null || p.suitableBusinessTypes.includes(filters.business)),
  );
}

/** Validates a goal query param against the known registry; null = invalid. */
export function validateGoalParam(value: string | null): SalesGoalId | null {
  const VALID: ReadonlyArray<SalesGoalId> = [
    'increase_sales_volume', 'increase_average_order_value', 'attract_new_customers',
    'clear_inventory', 'increase_profit', 'encourage_repeat_purchase',
  ];
  return value && (VALID as readonly string[]).includes(value) ? (value as SalesGoalId) : null;
}

/**
 * Deterministic related-promotion matching: shared categories + shared goals
 * + shared business types, stable ordering, max 3, excluding the current one.
 */
export function relatedPromotions(
  current: PromotionDefinition,
  all: PromotionDefinition[],
  limit = 3,
): PromotionDefinition[] {
  return all
    .filter((p) => p.id !== current.id)
    .map((p) => {
      const sharedCategories = p.categoryIds.filter((c) => current.categoryIds.includes(c)).length;
      const sharedGoals = p.salesGoalIds.filter((g) => current.salesGoalIds.includes(g)).length;
      const sharedBusiness = p.suitableBusinessTypes.filter((b) =>
        current.suitableBusinessTypes.includes(b),
      ).length;
      return { promotion: p, score: sharedCategories * 3 + sharedGoals * 2 + sharedBusiness };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.promotion.id.localeCompare(b.promotion.id))
    .slice(0, limit)
    .map((entry) => entry.promotion);
}

/**
 * Deterministic featured promotion for the banner: the first enabled
 * promotion suitable for the user's saved business category (P01 otherwise).
 * Pure metadata matching — no AI, no popularity claims.
 */
export function featuredPromotion(
  promotions: PromotionDefinition[],
  businessType: string | null,
): PromotionDefinition | null {
  if (promotions.length === 0) return null;
  if (businessType) {
    const match = promotions.find((p) => p.suitableBusinessTypes.includes(businessType as BusinessCategoryId));
    if (match) return match;
  }
  return promotions[0] ?? null;
}
