import type {
  CostBreakdown, EvaluationTraceEntry, FinancialWarning, MoneySen, PercentageBasisPoints,
  PromotionFinancialResult, ProductSnapshot, ProductQuantity, TransactionScenario,
} from './financial.types.js';
import { ceilSen } from './money.utils.js';

/**
 * Contribution utils — the shared completion layer every evaluator uses.
 * Evaluators compute revenue + cost components; this module derives
 * contribution, margin, break-even, target-margin price and warnings.
 */

export interface CoreNumbers {
  normalMerchandiseValueSen: MoneySen;
  discountSen: MoneySen;
  revenueSen: MoneySen;
  paidProductsSen: MoneySen;
  freeProductsSen: MoneySen;
  giftRetailValueSen: MoneySen | null;
  additionalVariableCostsSen: MoneySen;
  /** Percentage-of-revenue fees (platform fee) computed on final revenue. */
  platformFeeSen: MoneySen;
}

export function deriveCostBreakdown(n: CoreNumbers): CostBreakdown {
  const totalVariableCostSen =
    n.paidProductsSen + n.freeProductsSen + n.additionalVariableCostsSen + n.platformFeeSen;
  return {
    paidProductsSen: n.paidProductsSen,
    freeProductsSen: n.freeProductsSen,
    additionalVariableCostsSen: n.additionalVariableCostsSen + n.platformFeeSen,
    totalVariableCostSen,
  };
}

export function deriveContribution(revenueSen: MoneySen, cost: CostBreakdown): MoneySen {
  return revenueSen - cost.totalVariableCostSen;
}

export function deriveMarginBps(contributionSen: MoneySen, revenueSen: MoneySen): PercentageBasisPoints | null {
  if (revenueSen === 0) return null; // never divide by zero
  return Math.round((contributionSen / revenueSen) * 10000);
}

export function deriveContributionStatus(contributionSen: MoneySen): 'positive' | 'break_even' | 'negative' {
  if (contributionSen > 0) return 'positive';
  if (contributionSen === 0) return 'break_even';
  return 'negative';
}

export function deriveTargetMarginStatus(
  marginBps: PercentageBasisPoints | null,
  targetMarginBps: PercentageBasisPoints,
): 'meets_target' | 'below_target' | 'unavailable' {
  if (marginBps === null) return 'unavailable';
  return marginBps >= targetMarginBps ? 'meets_target' : 'below_target';
}

/**
 * Minimum revenue for the target margin:
 * Required = TotalCost / (1 − target) — ceiling to the next sen.
 * Percentage-of-revenue fees are incorporated: with fee fraction f,
 * Required = TotalCost / (1 − target − f) when the denominator is positive.
 */
export function minimumTargetRevenue(
  totalCostSen: MoneySen,
  targetMarginBps: PercentageBasisPoints,
  platformFeeBps: PercentageBasisPoints = 0,
): MoneySen | null {
  const denominator = 10000 - targetMarginBps - platformFeeBps;
  if (denominator <= 0) return null; // unreachable target
  return ceilSen((totalCostSen * 10000) / denominator);
}

/** Standard warning set derived from core numbers. */
export function deriveWarnings(n: CoreNumbers, contributionSen: MoneySen, targetMarginBps: PercentageBasisPoints, marginBps: PercentageBasisPoints | null): FinancialWarning[] {
  const warnings: FinancialWarning[] = [];
  if (n.revenueSen > n.normalMerchandiseValueSen) {
    warnings.push({ code: 'PRICE_ABOVE_NORMAL', severity: 'warning', messageKey: 'priceAboveNormal' });
  }
  if (contributionSen < 0) {
    warnings.push({ code: 'BELOW_COST', severity: 'error', messageKey: 'belowCost' });
  } else if (contributionSen === 0) {
    warnings.push({ code: 'ZERO_CONTRIBUTION', severity: 'warning', messageKey: 'zeroContribution' });
  }
  if (marginBps !== null && marginBps < targetMarginBps) {
    warnings.push({ code: 'BELOW_TARGET_MARGIN', severity: 'warning', messageKey: 'belowTargetMargin' });
  }
  return warnings;
}

/** Customer savings: normal paid value − actual payment (never negative). */
export function deriveCustomerSavings(normalPaidValueSen: MoneySen, revenueSen: MoneySen): MoneySen {
  const savings = normalPaidValueSen - revenueSen;
  return savings > 0 ? savings : 0;
}

/** Stock validation — advisory only, never auto-deduction. */
export function stockWarnings(required: ProductQuantity[], products: Map<string, ProductSnapshot>): FinancialWarning[] {
  const warnings: FinancialWarning[] = [];
  for (const item of required) {
    const product = products.get(item.productId);
    if (!product) continue;
    if (product.stockQuantity === null) {
      warnings.push({ code: 'UNKNOWN_STOCK', severity: 'info', messageKey: 'unknownStock', blockId: product.id });
    } else if (product.stockQuantity < item.quantity) {
      warnings.push({ code: 'INSUFFICIENT_STOCK', severity: 'warning', messageKey: 'insufficientStock', blockId: product.id });
    }
  }
  return warnings;
}

/** Builds the final result from core numbers + trace. */
export function assembleResult(
  n: CoreNumbers,
  trace: EvaluationTraceEntry[],
  warnings: FinancialWarning[],
  opts: { targetMarginBps: PercentageBasisPoints; status?: PromotionFinancialResult['status'] },
): PromotionFinancialResult {
  const cost = deriveCostBreakdown(n);
  const contribution = deriveContribution(n.revenueSen, cost);
  const marginBps = deriveMarginBps(contribution, n.revenueSen);
  const breakEven = cost.totalVariableCostSen;
  const minTarget = minimumTargetRevenue(
    cost.totalVariableCostSen,
    opts.targetMarginBps,
    n.platformFeeSen > 0 && n.revenueSen > 0
      ? Math.round((n.platformFeeSen / n.revenueSen) * 10000)
      : 0,
  );
  return {
    status: opts.status ?? 'calculated',
    currency: 'MYR',
    normalMerchandiseValueSen: n.normalMerchandiseValueSen,
    discountSen: n.discountSen,
    revenueSen: n.revenueSen,
    costBreakdown: cost,
    contributionSen: contribution,
    contributionMarginBps: marginBps,
    customerSavingsSen: deriveCustomerSavings(n.normalMerchandiseValueSen, n.revenueSen),
    giftRetailValueSen: n.giftRetailValueSen,
    breakEvenRevenueSen: breakEven,
    minimumTargetRevenueSen: minTarget,
    contributionStatus: deriveContributionStatus(contribution),
    targetMarginStatus: deriveTargetMarginStatus(marginBps, opts.targetMarginBps),
    warnings: [...warnings, ...deriveWarnings(n, contribution, opts.targetMarginBps, marginBps)],
    evaluationTrace: trace,
    lineItems: [],
  };
}

/** Required scenario helper: does the scenario contain this product? */
export function scenarioQuantity(scenario: TransactionScenario, productId: string): number {
  return scenario.purchasedQuantities[productId] ?? 0;
}
