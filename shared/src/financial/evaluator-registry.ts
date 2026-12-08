import type { PromotionFinancialModel } from '../constants/promotion-registry.js';
import {
  bundleEvaluator, fixedUnitPriceEvaluator,
} from './evaluators/bundle.evaluator.js';
import {
  percentageDiscountEvaluator, fixedAmountDiscountEvaluator, thresholdDiscountEvaluator,
  buyXGetYEvaluator, conditionalAddOnEvaluator, freeGiftEvaluator, quantityTierEvaluator,
  customBundleEvaluator, deferredRewardEvaluator, freeSampleEvaluator, tieredPackagesEvaluator,
} from './evaluators/index.js';
import type { Evaluator } from './evaluators/evaluator.types.js';

/**
 * Financial model → evaluator registry.
 * Multiple promotion types reuse the same financial model evaluator; the
 * promotion TYPE differences live in configuration, not calculation.
 */
const REGISTRY: Record<PromotionFinancialModel, Evaluator> = {
  fixed_bundle_price: bundleEvaluator,
  percentage_discount: percentageDiscountEvaluator,
  fixed_amount_discount: fixedAmountDiscountEvaluator,
  buy_x_get_y: buyXGetYEvaluator,
  quantity_tier_price: quantityTierEvaluator,
  conditional_add_on: conditionalAddOnEvaluator,
  free_gift: freeGiftEvaluator,
  threshold_discount: thresholdDiscountEvaluator,
  tiered_packages: tieredPackagesEvaluator,
  fixed_unit_price: fixedUnitPriceEvaluator,
  free_sample: freeSampleEvaluator,
  future_voucher: deferredRewardEvaluator,
  loyalty_reward: deferredRewardEvaluator,
  referral_reward: deferredRewardEvaluator,
  custom_bundle_selection: customBundleEvaluator,
};

export function evaluatorForModel(model: string): Evaluator | null {
  return (REGISTRY as Record<string, Evaluator>)[model] ?? null;
}

/** Capability mapping: which promotion ids route to which financial model. */
export const PROMOTION_MODEL_SUPPORT: Record<string, { model: string; supported: 'full' | 'conditional' | 'deferred' }> = {
  P01: { model: 'fixed_bundle_price', supported: 'full' },
  P02: { model: 'buy_x_get_y', supported: 'full' },
  P03: { model: 'buy_x_get_y', supported: 'full' },
  P04: { model: 'custom_bundle_selection', supported: 'conditional' },
  P05: { model: 'conditional_add_on', supported: 'full' },
  P06: { model: 'quantity_tier_price', supported: 'full' },
  P07: { model: 'free_gift', supported: 'full' },
  P08: { model: 'percentage_discount', supported: 'full' },
  P09: { model: 'fixed_unit_price', supported: 'full' },
  P10: { model: 'fixed_unit_price', supported: 'full' },
  P11: { model: 'percentage_discount', supported: 'full' },
  P12: { model: 'fixed_bundle_price', supported: 'full' },
  P13: { model: 'fixed_bundle_price', supported: 'full' },
  P14: { model: 'percentage_discount', supported: 'full' },
  P15: { model: 'loyalty_reward', supported: 'deferred' },
  P16: { model: 'referral_reward', supported: 'deferred' },
  P17: { model: 'future_voucher', supported: 'deferred' },
  P18: { model: 'referral_reward', supported: 'deferred' },
  P19: { model: 'custom_bundle_selection', supported: 'conditional' },
  P20: { model: 'fixed_unit_price', supported: 'full' },
  P21: { model: 'free_sample', supported: 'deferred' },
  P22: { model: 'conditional_add_on', supported: 'full' },
  P23: { model: 'conditional_add_on', supported: 'full' },
  P24: { model: 'percentage_discount', supported: 'full' },
  P25: { model: 'quantity_tier_price', supported: 'full' },
  P26: { model: 'threshold_discount', supported: 'full' },
  P27: { model: 'fixed_unit_price', supported: 'full' },
  P28: { model: 'fixed_unit_price', supported: 'full' },
  P29: { model: 'custom_bundle_selection', supported: 'conditional' },
  P30: { model: 'tiered_packages', supported: 'full' },
};
