/**
 * Financial engine types — pure data contracts shared by every evaluator.
 * All money is integer sen; percentages are basis points (1% = 100 bps).
 */

export type MoneySen = number;
export type PercentageBasisPoints = number;

/** Validated current product snapshot supplied by the application data provider. */
export interface ProductSnapshot {
  id: string;
  name: string;
  category?: import('../constants/promotion-registry.js').BusinessCategoryId;
  unitCostSen: MoneySen;
  normalPriceSen: MoneySen;
  unit: string;
  stockQuantity: number | null;
  status: 'active' | 'archived';
  updatedAt: string;
}

export interface ProductQuantity {
  productId: string;
  quantity: number;
}

/** Additional entered costs (all optional). */
export interface AdditionalCosts {
  /** Per-transaction packaging cost (sen). */
  packagingSen?: MoneySen;
  /** Per-transaction delivery absorbed by merchant (sen). */
  deliverySen?: MoneySen;
  /** Per-transaction fixed fee (sen). */
  fixedFeeSen?: MoneySen;
  /** Percentage-of-revenue platform fee (basis points). */
  platformFeeBps?: PercentageBasisPoints;
  /** Other per-transaction variable cost (sen). */
  otherSen?: MoneySen;
  /** One-time campaign fixed expenditure (sen) — NOT per transaction. */
  campaignFixedExpenditureSen?: MoneySen;
}

/** A validated promotion block to evaluate (from the Step 08 contract). */
export interface PromotionBlockInput {
  blockId: string;
  promotionId: string;
  values: Record<string, unknown>;
}

export type CombinationMode = 'independent' | 'combined' | 'alternative';

/** Transaction scenario inputs — what the customer actually does. */
export interface TransactionScenario {
  /** Actual purchased quantities (productId → qty). */
  purchasedQuantities: Record<string, number>;
  /** Optional add-on purchases (blockId → accepted). */
  acceptedAddOns?: string[];
  /** Selected package tier label where applicable. */
  selectedTier?: string;
  /** ISO transaction date-time (Asia/Kuala_Lumpur semantics). */
  transactionAt?: string;
  /** Customer eligibility confirmations (blockId → confirmed). */
  eligibilityConfirmed?: Record<string, boolean>;
  /** Which alternative offer applies (blockId) in alternative mode. */
  selectedOfferBlockId?: string;
  /** Actual selected mix-and-match product ids per block. */
  mixAndMatchSelections?: Record<string, string[]>;
}

export interface EvaluationRequest {
  campaignName: string;
  combinationMode: CombinationMode;
  promotionBlocks: PromotionBlockInput[];
  scenario: TransactionScenario;
  additionalCosts: AdditionalCosts;
  /** Target contribution margin in basis points (2500 = 25%). */
  targetMarginBps: PercentageBasisPoints;
  /** Baseline transactions for volume compensation. */
  baselineTransactionCount?: number;
}

export type FinancialStatus =
  | 'calculated'
  | 'conditional'
  | 'requires_input'
  | 'incompatible'
  | 'unsupported'
  | 'invalid';

export type ContributionStatus = 'positive' | 'break_even' | 'negative' | 'unavailable';
export type TargetMarginStatus = 'meets_target' | 'below_target' | 'unavailable';

export interface FinancialLineItem {
  code: string;
  blockId?: string;
  amountSen?: MoneySen;
  productId?: string;
  explanationKey: string;
}

export interface FinancialWarning {
  code: string;
  blockId?: string;
  severity: 'info' | 'warning' | 'error';
  messageKey: string;
}

export interface EvaluationTraceEntry {
  stage: number;
  stageKey: string;
  blockId?: string;
  amountSen?: MoneySen;
  subtotalAfterSen?: MoneySen;
  productId?: string;
  explanationKey: string;
}

export interface CostBreakdown {
  paidProductsSen: MoneySen;
  freeProductsSen: MoneySen;
  additionalVariableCostsSen: MoneySen;
  totalVariableCostSen: MoneySen;
}

export interface PromotionFinancialResult {
  status: FinancialStatus;
  currency: 'MYR';
  normalMerchandiseValueSen: MoneySen | null;
  discountSen: MoneySen | null;
  revenueSen: MoneySen | null;
  costBreakdown: CostBreakdown | null;
  contributionSen: MoneySen | null;
  contributionMarginBps: PercentageBasisPoints | null;
  customerSavingsSen: MoneySen | null;
  /** Retail value of free gifts at normal prices (reported separately). */
  giftRetailValueSen: MoneySen | null;
  breakEvenRevenueSen: MoneySen | null;
  minimumTargetRevenueSen: MoneySen | null;
  contributionStatus: ContributionStatus;
  targetMarginStatus: TargetMarginStatus;
  warnings: FinancialWarning[];
  evaluationTrace: EvaluationTraceEntry[];
  lineItems: FinancialLineItem[];
  /** Issues when status is not calculated. */
  issues?: FinancialWarning[];
}

export interface VolumeCompensation {
  baselineTransactionCount: number | null;
  baselineContributionSen: MoneySen | null;
  requiredPromotionTransactions: number | null;
  additionalTransactions: number | null;
  volumeIncreasePercent: number | null;
  messageKey: string;
}

export interface SimulationResult {
  transactionCount: number;
  scenarioRevenueSen: MoneySen;
  scenarioVariableCostSen: MoneySen;
  scenarioAdditionalCostsSen: MoneySen;
  totalContributionSen: MoneySen;
  contributionAfterCampaignExpenditureSen: MoneySen | null;
  campaignBreakEvenTransactions: number | null;
  productQuantitiesRequired: ProductQuantity[];
  stockWarnings: FinancialWarning[];
}

export interface ComparisonScenarioResult {
  scenarioId: string;
  label: string;
  result: PromotionFinancialResult;
  volumeCompensation: VolumeCompensation | null;
}

export interface ComparisonIndicators {
  highestContributionScenarioId: string | null;
  highestMarginScenarioId: string | null;
  lowestPaymentScenarioId: string | null;
  largestSavingsScenarioId: string | null;
  meetsTargetMarginScenarioIds: string[];
}

export interface ComparisonResult {
  scenarios: ComparisonScenarioResult[];
  indicators: ComparisonIndicators;
  differingContents: boolean;
}
