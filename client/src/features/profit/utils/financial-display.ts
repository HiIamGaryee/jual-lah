/** Display-side mirror of the engine's target-margin formula (for hints only). */
export function minimumTargetRevenueEquivalent(
  totalCostSen: number,
  targetMarginBps: number,
): number | null {
  const denominator = 10000 - targetMarginBps;
  if (denominator <= 0) return null;
  return Math.ceil((totalCostSen * 10000) / denominator);
}
