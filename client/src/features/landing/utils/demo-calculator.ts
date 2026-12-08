/**
 * Public promotion demo calculator — pure TypeScript, integer sen.
 *
 * This is the public demonstration implementation. The authoritative profit
 * engine arrives in Step 09 and may extend or replace it; keep formulas here
 * so they can be moved to @jual-lah/shared later.
 *
 * Formulas (per Step 03 spec):
 * - originalPriceSen = Σ(normalUnitPriceSen × qty)
 * - totalCostSen     = Σ(unitCostSen × qty) + extraCostSen
 * - contributionSen  = promoPriceSen − totalCostSen
 * - marginPercent    = contribution / promoPrice × 100 (promoPrice > 0)
 * - breakEvenSen     = totalCostSen
 * - targetPriceSen   = ceil(totalCost / (1 − targetMargin/100)) to next sen
 * - savingsSen       = originalPriceSen − promoPriceSen
 */

export interface DemoProduct {
  id: string;
  /** i18n key fragment under landing.demo.products. */
  nameKey: string;
  unitCostSen: number;
  normalPriceSen: number;
}

export interface DemoSelection {
  productId: string;
  /** Integer quantity ≥ 0. */
  quantity: number;
}

export interface DemoInput {
  selections: DemoSelection[];
  /** Promotional selling price for the whole bundle, integer sen ≥ 0. */
  promoPriceSen: number;
  /** Additional packaging/variable cost, integer sen ≥ 0. */
  extraCostSen: number;
  /** Target contribution margin, 0–99 integer percent. */
  targetMarginPercent: number;
}

export interface DemoResult {
  /** True when at least one product has quantity ≥ 1. */
  hasSelection: boolean;
  originalPriceSen: number;
  productCostSen: number;
  extraCostSen: number;
  totalCostSen: number;
  promoPriceSen: number;
  /** Savings for the customer; negative means promo price exceeds normal. */
  savingsSen: number;
  contributionSen: number;
  /** Rounded to one decimal; null when promoPriceSen is 0. */
  marginPercent: number | null;
  breakEvenSen: number;
  /** Minimum promo price to hit the target margin; null when unreachable
   *  (target margin ≥ 100 is prevented by validation). */
  targetPriceSen: number | null;
  /** Derived display state for the summary card. */
  status: 'no-selection' | 'below-cost' | 'below-target' | 'on-target';
}

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: 'nasi-lemak', nameKey: 'nasiLemak', unitCostSen: 250, normalPriceSen: 500 },
  { id: 'teh-ais', nameKey: 'tehAis', unitCostSen: 80, normalPriceSen: 250 },
  { id: 'karipap', nameKey: 'karipap', unitCostSen: 50, normalPriceSen: 150 },
];

const clampQuantity = (qty: number): number =>
  Number.isInteger(qty) && qty > 0 ? Math.min(qty, 99) : 0;

const clampPercent = (pct: number): number =>
  Number.isFinite(pct) ? Math.max(0, Math.min(99, Math.round(pct))) : 0;

/** Computes the demo result. All arithmetic in integer sen; no rounding drift. */
export function calculateDemo(input: DemoInput): DemoResult {
  const promoPriceSen = Math.max(0, Math.trunc(input.promoPriceSen) || 0);
  const extraCostSen = Math.max(0, Math.trunc(input.extraCostSen) || 0);
  const targetMarginPercent = clampPercent(input.targetMarginPercent);

  let originalPriceSen = 0;
  let productCostSen = 0;
  let hasSelection = false;

  for (const selection of input.selections) {
    const product = DEMO_PRODUCTS.find((p) => p.id === selection.productId);
    if (!product) continue;
    const qty = clampQuantity(selection.quantity);
    if (qty > 0) hasSelection = true;
    originalPriceSen += product.normalPriceSen * qty;
    productCostSen += product.unitCostSen * qty;
  }

  const totalCostSen = productCostSen + extraCostSen;
  const contributionSen = promoPriceSen - totalCostSen;
  const savingsSen = originalPriceSen - promoPriceSen;
  const marginPercent =
    promoPriceSen > 0 ? Math.round((contributionSen / promoPriceSen) * 1000) / 10 : null;

  // Minimum price = total cost / (1 − margin), rounded UP to the next sen.
  const denominator = 1 - targetMarginPercent / 100;
  const targetPriceSen =
    denominator > 0 && totalCostSen > 0 ? Math.ceil(totalCostSen / denominator) : null;

  let status: DemoResult['status'];
  if (!hasSelection) {
    status = 'no-selection';
  } else if (contributionSen < 0) {
    status = 'below-cost';
  } else if (marginPercent !== null && marginPercent < targetMarginPercent) {
    status = 'below-target';
  } else {
    status = 'on-target';
  }

  return {
    hasSelection,
    originalPriceSen,
    productCostSen,
    extraCostSen,
    totalCostSen,
    promoPriceSen,
    savingsSen,
    contributionSen,
    marginPercent,
    breakEvenSen: totalCostSen,
    targetPriceSen,
    status,
  };
}
