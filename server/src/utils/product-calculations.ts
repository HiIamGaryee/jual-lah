/**
 * Shared product financial calculations (integer sen).
 *
 * profitSen = sellingPriceSen − costPriceSen
 * marginPercent = profit / sellingPrice × 100 (null when selling price is 0)
 *
 * Rounded for DISPLAY ONLY; underlying monetary values stay integer sen.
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
