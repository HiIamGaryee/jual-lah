import type {
  EvaluationRequest, EvaluationTraceEntry, FinancialWarning, PromotionFinancialResult,
  ProductSnapshot, VolumeCompensation,
  ProductQuantity,
} from './financial.types.js';
import { TransactionLedger } from './transaction-ledger.js';
import { evaluatorForModel } from './evaluator-registry.js';
import { evaluateEligibility } from './eligibility-engine.js';
import {
  assembleResult, stockWarnings, CoreNumbers,
} from './contribution.utils.js';
import type { EvaluatorResult } from './evaluators/evaluator.types.js';
import { applyBps } from './money.utils.js';
import type { PromotionDataset } from '../constants/promotion-registry.js';

/**
 * Financial engine — the deterministic orchestrator.
 *
 * Canonical evaluation sequence:
 * 1 validated current products → 2 scenario contents →
 * 3 eligibility → 4-9 pricing/reward stages via evaluators+ledger →
 * 10 delivered products → 11 fees → 12 contribution → 13 stock →
 * 14 results + trace.
 */
export interface EngineInput {
  request: EvaluationRequest;
  products: Map<string, ProductSnapshot>;
  dataset: PromotionDataset;
}

export interface EngineOutput {
  result: PromotionFinancialResult;
  volumeCompensation: VolumeCompensation | null;
  /** Per-block evaluator outcomes for the UI. */
  blockOutcomes: Array<{ blockId: string; promotionId: string; outcome: EvaluatorResult }>;
  deliveredQuantities: ProductQuantity[];
}

export function evaluateTransaction(input: EngineInput): EngineOutput {
  const { request, products, dataset } = input;
  const trace: EvaluationTraceEntry[] = [];
  const warnings: FinancialWarning[] = [];
  const blockOutcomes: EngineOutput['blockOutcomes'] = [];

  // The ledger prevents double counting across blocks.
  const ledger = new TransactionLedger(products, trace);
  let sawConditional = false;
  let sawConflict = false;
  let sawRequiresInput = false;
  let sawApplied = false;

  const activeBlocks =
    request.combinationMode === 'alternative'
      ? request.promotionBlocks.filter((b) => b.blockId === request.scenario.selectedOfferBlockId)
      : request.promotionBlocks;

  trace.push({
    stage: 2,
    stageKey: 'scenario',
    explanationKey: 'scenarioEstablished',
  });

  for (const block of activeBlocks) {
    const definition = dataset.promotions.find((p: { id: string }) => p.id === block.promotionId);
    if (!definition || !definition.enabled) {
      blockOutcomes.push({
        blockId: block.blockId, promotionId: block.promotionId,
        outcome: { status: 'unsupported', reason: 'unknown_promotion' },
      });
      warnings.push({ code: 'UNKNOWN_PROMOTION', blockId: block.blockId, severity: 'error', messageKey: 'unknownPromotion' });
      sawConflict = true;
      continue;
    }

    // Stage 3: eligibility (time windows, groups, thresholds)
    const eligibility = evaluateEligibility(block, request.scenario);
    if (!eligibility.eligible) {
      blockOutcomes.push({
        blockId: block.blockId, promotionId: block.promotionId,
        outcome: { status: 'not_eligible', reason: eligibility.reason },
      });
      if (eligibility.reason === 'not_confirmed') sawRequiresInput = true;
      continue;
    }

    // Stages 4-9: the model evaluator applies its effects to the ledger
    const evaluator = evaluatorForModel(definition.financialModel);
    if (!evaluator) {
      blockOutcomes.push({
        blockId: block.blockId, promotionId: block.promotionId,
        outcome: { status: 'unsupported', reason: 'no_evaluator' },
      });
      continue;
    }

    const outcome = evaluator({
      block, products, scenario: request.scenario, ledger, trace, warnings,
    });
    blockOutcomes.push({ blockId: block.blockId, promotionId: block.promotionId, outcome });
    if (outcome.status === 'conditional') sawConditional = true;
    if (outcome.status === 'applied') sawApplied = true;
    if (outcome.status === 'conflict') sawConflict = true;
    if (outcome.status === 'requires_input') sawRequiresInput = true;
  }

  // Stage 11: fees + additional costs on final revenue
  const revenueBeforeFees = ledger.paidRevenue();
  const platformFeeBps = request.additionalCosts.platformFeeBps ?? 0;
  const platformFeeSen = platformFeeBps > 0 ? applyBps(revenueBeforeFees, platformFeeBps) : 0;
  const additionalCostsSen =
    (request.additionalCosts.packagingSen ?? 0) +
    (request.additionalCosts.deliverySen ?? 0) +
    (request.additionalCosts.fixedFeeSen ?? 0) +
    (request.additionalCosts.otherSen ?? 0);

  trace.push({
    stage: 11,
    stageKey: 'fees',
    amountSen: platformFeeSen + additionalCostsSen,
    explanationKey: 'additionalCostsApplied',
  });

  // Stage 12: contribution via the shared derivation layer
  const normalPaidValue = ledger.normalPaidValue();
  const core: CoreNumbers = {
    normalMerchandiseValueSen: normalPaidValue,
    discountSen: Math.max(0, normalPaidValue - revenueBeforeFees),
    revenueSen: revenueBeforeFees,
    paidProductsSen: ledger.paidCost(),
    freeProductsSen: ledger.freeCost(),
    giftRetailValueSen: ledger.freeRetailValue(),
    additionalVariableCostsSen: additionalCostsSen,
    platformFeeSen,
  };

  trace.push({
    stage: 12,
    stageKey: 'contribution',
    explanationKey: 'contributionDerived',
  });

  // Stage 13: stock validation (advisory)
  const requiredQuantities = ledger.all().map((entry) => ({ productId: entry.productId, quantity: entry.paidQty + entry.freeQty }));
  const stock = stockWarnings(requiredQuantities, products);
  warnings.push(...stock);

  // Stage 14: status
  const status: PromotionFinancialResult['status'] = sawConflict
    ? 'incompatible'
    : sawRequiresInput || !sawApplied && !sawConditional
      ? 'requires_input'
      : sawConditional
        ? 'conditional'
        : 'calculated';

  const result = assembleResult(core, trace, warnings, {
    targetMarginBps: request.targetMarginBps,
    status,
  });

  // Volume compensation (sales volume to match normal-price baseline)
  const volume = computeVolumeCompensation(
    normalPaidValue,
    ledger.paidCost(),
    result.contributionSen,
    request.baselineTransactionCount ?? null,
  );

  return { result, volumeCompensation: volume, blockOutcomes, deliveredQuantities: requiredQuantities };
}

/**
 * Required promotion transactions to match the normal-price baseline
 * contribution: Ceiling(baselineTotal / contributionPerTx).
 */
export function computeVolumeCompensation(
  normalPaidValueSen: number,
  paidCostSen: number,
  promotionContributionSen: number | null,
  baselineCount: number | null,
): VolumeCompensation | null {
  if (baselineCount === null || baselineCount <= 0) return null;
  const normalContribution = normalPaidValueSen - paidCostSen;
  if (normalContribution <= 0) return null;
  const baselineTotal = normalContribution * baselineCount;

  if (promotionContributionSen === null || promotionContributionSen <= 0) {
    return {
      baselineTransactionCount: baselineCount,
      baselineContributionSen: baselineTotal,
      requiredPromotionTransactions: null,
      additionalTransactions: null,
      volumeIncreasePercent: null,
      messageKey: 'volumeCannotRecover',
    };
  }

  const required = Math.ceil(baselineTotal / promotionContributionSen);
  const additional = required - baselineCount;
  const increasePercent = Math.round((additional / baselineCount) * 100);
  return {
    baselineTransactionCount: baselineCount,
    baselineContributionSen: baselineTotal,
    requiredPromotionTransactions: required,
    additionalTransactions: additional,
    volumeIncreasePercent: increasePercent,
    messageKey: additional > 0 ? 'volumeCompensationRequired' : 'volumeNotRequired',
  };
}

