/**
 * Product financial calculations — mirrors the server util exactly so the
 * live preview, cards and detail views agree with backend values.
 * Integer sen; percentages rounded only for display.
 */
export interface ProductProfitInfo {
  profitSen: number;
  /** Rounded to 2 decimals; null when selling price is zero. */
  marginPercent: number | null;
  status: 'profit' | 'break-even' | 'loss' | 'zero-price';
}

export function calculateProductProfit(
  costPriceSen: number,
  sellingPriceSen: number,
): ProductProfitInfo {
  const profitSen = Math.round(sellingPriceSen - costPriceSen);
  const marginPercent =
    sellingPriceSen > 0
      ? Math.round((profitSen / sellingPriceSen) * 10000) / 100
      : null;

  let status: ProductProfitInfo['status'];
  if (sellingPriceSen === 0) {
    status = 'zero-price';
  } else if (profitSen > 0) {
    status = 'profit';
  } else if (profitSen === 0) {
    status = 'break-even';
  } else {
    status = 'loss';
  }

  return { profitSen, marginPercent, status };
}
