/**
 * Canonical promotion registry — stable identifiers shared by the server,
 * client and future AI engine. Never translate these values.
 */

export const PROMOTION_CATEGORY_IDS = [
  'bundle', 'quantity', 'discount', 'gift', 'time_based',
  'customer_acquisition', 'retention', 'upgrade', 'seasonal', 'custom_selection',
] as const;
export type PromotionCategoryId = (typeof PROMOTION_CATEGORY_IDS)[number];

export const SALES_GOAL_IDS = [
  'increase_sales_volume', 'increase_average_order_value', 'attract_new_customers',
  'clear_inventory', 'increase_profit', 'encourage_repeat_purchase',
] as const;
export type SalesGoalId = (typeof SALES_GOAL_IDS)[number];

export const BUSINESS_CATEGORY_IDS = [
  'food', 'beverage', 'bakery', 'clothing', 'accessories',
  'grocery', 'beauty', 'handmade', 'services', 'other',
] as const;
export type BusinessCategoryId = (typeof BUSINESS_CATEGORY_IDS)[number];

export const FINANCIAL_MODEL_IDS = [
  'fixed_bundle_price', 'percentage_discount', 'fixed_amount_discount', 'buy_x_get_y',
  'quantity_tier_price', 'conditional_add_on', 'free_gift', 'threshold_discount',
  'tiered_packages', 'fixed_unit_price', 'free_sample', 'future_voucher',
  'loyalty_reward', 'referral_reward', 'custom_bundle_selection',
] as const;
export type PromotionFinancialModel = (typeof FINANCIAL_MODEL_IDS)[number];

export const CONFIGURATION_FIELD_TYPES = [
  'product_select', 'product_multi_select', 'product_quantity_list', 'currency_sen',
  'integer_quantity', 'percentage', 'date_range', 'time_range', 'customer_group',
  'purchase_threshold', 'optional_text', 'package_tiers',
] as const;
export type ConfigurationFieldType = (typeof CONFIGURATION_FIELD_TYPES)[number];

export const RISK_FLAG_IDS = [
  'below_cost', 'zero_margin', 'below_target_margin', 'missing_cost', 'insufficient_stock',
  'high_gift_cost', 'unknown_redemption_cost', 'duplicate_discount', 'ambiguous_stacking',
  'misleading_reference_price', 'fabricated_scarcity', 'complex_eligibility',
  'unverified_customer_eligibility', 'unknown_package_cost', 'future_tracking_required',
] as const;
export type PromotionRiskFlag = (typeof RISK_FLAG_IDS)[number];

export const PSYCHOLOGY_CANDIDATE_IDS = [
  'anchoring_effect', 'zero_price_effect', 'quantity_anchoring', 'choice_and_autonomy',
  'mental_accounting', 'time_limited_offers', 'temporal_incentives', 'genuine_scarcity',
  'group_consumption_context', 'price_sensitivity', 'goal_gradient_effect',
  'trial_incentives', 'future_purchase_incentives', 'social_influence',
  'curiosity_and_uncertainty', 'perceived_risk_reduction', 'product_trial_and_reciprocity',
  'relative_value', 'complementarity', 'contextual_relevance', 'social_consumption',
  'spending_thresholds', 'scarcity_effect', 'decision_simplicity', 'compromise_effect',
] as const;
export type PsychologyCandidateId = (typeof PSYCHOLOGY_CANDIDATE_IDS)[number];

export const EVIDENCE_STATUS_VALUES = ['pending_review', 'provisional', 'verified'] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUS_VALUES)[number];

export const OPERATIONAL_CAPABILITIES = ['manual', 'future_tracking_required'] as const;
export type OperationalCapability = (typeof OPERATIONAL_CAPABILITIES)[number];

export const STACKING_POLICIES = [
  'not_stackable', 'explicit_validation_required', 'time_compatible',
] as const;
export type StackingPolicy = (typeof STACKING_POLICIES)[number];

/** All 30 stable promotion ids in canonical order. */
export const PROMOTION_IDS = [
  'P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10',
  'P11', 'P12', 'P13', 'P14', 'P15', 'P16', 'P17', 'P18', 'P19', 'P20',
  'P21', 'P22', 'P23', 'P24', 'P25', 'P26', 'P27', 'P28', 'P29', 'P30',
] as const;
export type PromotionId = (typeof PROMOTION_IDS)[number];

export interface LocalizedText {
  ms: string;
  en: string;
  zh: string;
}

export interface PromotionExampleProduct {
  name: LocalizedText;
  quantity: number;
  costSen: number;
  sellingPriceSen: number;
}

export interface PromotionExample {
  /** Always 'illustrative' in this dataset — never presented as real cases. */
  type: 'illustrative';
  products: PromotionExampleProduct[];
  promotionPriceSen: number;
  description: LocalizedText;
}

export interface PromotionConfigurationField {
  key: string;
  type: ConfigurationFieldType;
  labelKey: LocalizedText;
  required: boolean;
  minimum?: number;
  maximum?: number;
  defaultValue?: number | string | null;
  helperKey?: LocalizedText;
}

export interface PromotionRequirements {
  minimumDistinctProducts: number;
  requiresKnownCost: boolean;
  requiresKnownSellingPrice: boolean;
  requiresKnownStock: boolean;
}

export interface PromotionCompatibility {
  stackingPolicy: StackingPolicy;
  conflictFlags: PromotionRiskFlag[];
  pricingRuleType: string;
  eligibilityRuleType: 'none' | 'time_window' | 'customer_group' | 'purchase_condition' | 'availability' | 'campaign';
  affectedProductScope: 'selected_products' | 'order' | 'product_pool';
}

export interface PromotionGuide {
  whatIsIt: LocalizedText;
  whenToUse: { ms: string[]; en: string[]; zh: string[] };
  howToDo: { ms: string[]; en: string[]; zh: string[] };
  cautions: { ms: string[]; en: string[]; zh: string[] };
}

export interface PsychologyCandidate {
  candidateId: PsychologyCandidateId;
  explanation: LocalizedText;
  limitation: LocalizedText;
  evidenceStatus: EvidenceStatus;
}

export interface PromotionDefinition {
  id: PromotionId;
  slug: string;
  enabled: boolean;
  categoryIds: PromotionCategoryId[];
  name: LocalizedText;
  description: LocalizedText;
  example: LocalizedText;
  salesGoalIds: SalesGoalId[];
  suitableBusinessTypes: BusinessCategoryId[];
  productRequirements: PromotionRequirements;
  financialModel: PromotionFinancialModel;
  configurationFields: PromotionConfigurationField[];
  psychologyCandidates: PsychologyCandidate[];
  compatibility: PromotionCompatibility;
  operationalRequirements: OperationalCapability[];
  riskFlags: PromotionRiskFlag[];
  examples: PromotionExample[];
  sourceReferences: Array<{
    id: string;
    note: LocalizedText;
    evidenceStatus: EvidenceStatus;
  }>;
  merchantGuide: PromotionGuide;
  searchAliases: string[];
}

export interface PromotionDataset {
  schemaVersion: number;
  datasetVersion: string;
  promotions: PromotionDefinition[];
}

/** Builder template-selection contract (Step 08 reads this). */
export interface PromotionTemplateSelection {
  promotionId: PromotionId;
  source: 'promotion_library';
}

/** Public projection subset for unauthenticated landing previews. */
export interface PublicPromotionPreview {
  id: PromotionId;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  example: LocalizedText;
  categoryIds: PromotionCategoryId[];
  surface: 'orange' | 'coral' | 'navy' | 'cream' | 'black';
}
