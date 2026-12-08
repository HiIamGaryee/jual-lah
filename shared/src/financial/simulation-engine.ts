import type {
  ComparisonIndicators, ComparisonResult, ComparisonScenarioResult,
  FinancialWarning, SimulationResult, ProductQuantity,
} from './financial.types.js';
import { evaluateTransaction } from './financial-engine.js';
import type { EngineInput } from './financial-engine.js';
import { FinancialInputError } from './money.utils.js';

/**
 * Simulation engine — scenario-based campaign totals from
 * merchant-entered transaction-count assumptions (never forecasts).
 */
export function simulateCampaign(
  base: EngineInput,
  simulationInputs: { transactionCount: number },
): SimulationResult {
  if (!Number.isSafeInteger(simulationInputs.transactionCount) || simulationInputs.transactionCount < 1 || simulationInputs.transactionCount > 100000) {
    throw new FinancialInputError('Invalid transaction count', 'INVALID_TRANSACTION_COUNT');
  }
  const { result, deliveredQuantities } = evaluateTransaction(base);
  if (result.status !== 'calculated' || result.contributionSen === null || result.revenueSen === null || !result.costBreakdown) {
    throw new Error('SCENARIO_NOT_CALCULATED');
  }
  const perTxContribution = result.contributionSen ?? 0;
  const campaignFixed = base.request.additionalCosts.campaignFixedExpenditureSen ?? 0;

  const revenue = (result.revenueSen ?? 0) * simulationInputs.transactionCount;
  const variableCost = (result.costBreakdown?.totalVariableCostSen ?? 0) * simulationInputs.transactionCount;
  const totalContribution = perTxContribution * simulationInputs.transactionCount;
  if (![revenue, variableCost, totalContribution, totalContribution - campaignFixed].every(Number.isSafeInteger)) {
    throw new FinancialInputError('Simulation exceeds safe integer range', 'SIMULATION_OVERFLOW');
  }

  const breakEvenTx =
    perTxContribution > 0 && campaignFixed > 0
      ? Math.ceil(campaignFixed / perTxContribution)
      : null;

  const quantities: ProductQuantity[] = deliveredQuantities.map((item) => ({ productId: item.productId, quantity: item.quantity * simulationInputs.transactionCount }));

  const stockWarnings: FinancialWarning[] = [];
  for (const item of quantities) {
    const product = base.products.get(item.productId);
    if (product?.stockQuantity != null && product.stockQuantity < item.quantity) {
      stockWarnings.push({
        code: 'INSUFFICIENT_STOCK',
        severity: 'warning',
        messageKey: 'insufficientStock',
        blockId: product.id,
      });
    }
  }

  return {
    transactionCount: simulationInputs.transactionCount,
    scenarioRevenueSen: revenue,
    scenarioVariableCostSen: variableCost,
    scenarioAdditionalCostsSen: campaignFixed,
    totalContributionSen: totalContribution,
    contributionAfterCampaignExpenditureSen:
      campaignFixed > 0 ? totalContribution - campaignFixed : totalContribution,
    campaignBreakEvenTransactions: breakEvenTx,
    productQuantitiesRequired: quantities,
    stockWarnings,
  };
}

/** Comparison engine — evaluates up to 4 scenarios and derives indicators. */
export function compareScenarios(
  scenarios: Array<{ scenarioId: string; label: string; input: EngineInput }>,
): ComparisonResult {
  const results: ComparisonScenarioResult[] = scenarios.map((s) => {
    const evaluation = evaluateTransaction(s.input);
    return {
      scenarioId: s.scenarioId,
      label: s.label,
      result: evaluation.result,
      volumeCompensation: evaluation.volumeCompensation,
    };
  });

  const calculated = results.filter((r) => r.result.status === 'calculated');

  const pick = (fn: (r: ComparisonScenarioResult) => number): string | null => {
    if (calculated.length === 0) return null;
    let best = calculated[0]!;
    for (const r of calculated) {
      if (fn(r) > fn(best)) best = r;
    }
    return fn(best) > Number.NEGATIVE_INFINITY ? best.scenarioId : null;
  };

  const indicators: ComparisonIndicators = {
    highestContributionScenarioId: pick((r) => r.result.contributionSen ?? Number.NEGATIVE_INFINITY),
    highestMarginScenarioId: pick((r) => r.result.contributionMarginBps ?? Number.NEGATIVE_INFINITY),
    lowestPaymentScenarioId: (() => {
      if (calculated.length === 0) return null;
      let best = calculated[0]!;
      for (const r of calculated) {
        if ((r.result.revenueSen ?? Infinity) < (best.result.revenueSen ?? Infinity)) best = r;
      }
      return best.scenarioId;
    })(),
    largestSavingsScenarioId: pick((r) => r.result.customerSavingsSen ?? Number.NEGATIVE_INFINITY),
    meetsTargetMarginScenarioIds: results
      .filter((r) => r.result.targetMarginStatus === 'meets_target')
      .map((r) => r.scenarioId),
  };

  // Different product contents disclosure
  const contentsSignature = (input: EngineInput): string =>
    JSON.stringify(
      Object.entries(input.request.scenario.purchasedQuantities).sort(([a], [b]) => a.localeCompare(b)),
    );
  const differingContents =
    new Set(scenarios.map((s) => contentsSignature(s.input))).size > 1;

  return { scenarios: results, indicators, differingContents };
}
