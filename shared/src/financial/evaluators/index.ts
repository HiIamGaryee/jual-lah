import type { Evaluator, EvaluatorContext } from './evaluator.types.js';
import { readProductId, readPercentage, readCurrencySen, readIntegerQuantity } from './evaluator.types.js';
import { applyBps } from '../money.utils.js';

/**
 * Discount evaluators — percentage, fixed amount and threshold.
 * Sequential application (never additive percentages).
 */

/** Percentage discount — P08 Flash Sale, P14 Student, P24 Seasonal. */
export const percentageDiscountEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const percent = readPercentage(ctx.block.values, 'discountPercent');
  if (percent === null) {
    return { status: 'requires_input', reason: 'missing_discount_percent' };
  }
  const productIds =
    ((ctx.block.values.products as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
  if (productIds.length === 0) {
    return { status: 'requires_input', reason: 'missing_products' };
  }

  const bps = percent * 100;
  let appliedAny = false;
  for (const productId of productIds) {
    const qty = ctx.scenario.purchasedQuantities[productId];
    if (!qty) continue;
    const entry = ctx.ledger.getEntry(productId);
    if (entry.paidQty === 0 && !ctx.ledger.claimPaid(productId, qty, ctx.block.blockId)) continue;
    if (entry.paidQty !== qty) return { status: 'conflict', reason: 'quantity_mismatch' };
    const product = ctx.products.get(productId);
    if (!product) continue;
    const lineValue = (entry.priceOverrideSen ?? product.normalPriceSen) * qty - entry.discountsAppliedSen;
    const discountSen = applyBps(lineValue, bps);
    if (discountSen > lineValue) {
      return { status: 'conflict', reason: 'discount_exceeds_value' };
    }
    ctx.ledger.addDiscount(productId, discountSen);
    appliedAny = true;
    ctx.trace.push({
      stage: 7,
      stageKey: 'line_discount',
      blockId: ctx.block.blockId,
      productId,
      amountSen: discountSen,
      explanationKey: 'percentageDiscountApplied',
    });
  }

  return appliedAny ? { status: 'applied' } : { status: 'not_eligible', reason: 'no_matching_purchase' };
};

/** Fixed amount discount. */
export const fixedAmountDiscountEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const discountSen = readCurrencySen(ctx.block.values, 'discountSen');
  if (discountSen === null) {
    return { status: 'requires_input', reason: 'missing_discount_amount' };
  }
  const productIds =
    ((ctx.block.values.products as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
  let subtotal = 0;
  for (const productId of productIds) {
    const qty = ctx.scenario.purchasedQuantities[productId];
    if (!qty) continue;
    const product = ctx.products.get(productId);
    if (!product) continue;
    const claimed = ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
    if (!claimed) continue;
    subtotal += product.normalPriceSen * qty;
  }
  if (subtotal === 0) {
    return { status: 'not_eligible', reason: 'no_matching_purchase' };
  }
  if (discountSen > subtotal) {
    ctx.warnings.push({
      code: 'DISCOUNT_EXCEEDS_SUBTOTAL',
      blockId: ctx.block.blockId,
      severity: 'error',
      messageKey: 'discountExceedsSubtotal',
    });
    return { status: 'conflict', reason: 'discount_exceeds_value' };
  }
  const first = productIds[0]!;
  ctx.ledger.addDiscount(first, discountSen);
  ctx.trace.push({
    stage: 8,
    stageKey: 'order_discount',
    blockId: ctx.block.blockId,
    amountSen: discountSen,
    explanationKey: 'fixedDiscountApplied',
  });
  return { status: 'applied' };
};

/** Threshold discount — P26. Explicit threshold basis: original value. */
export const thresholdDiscountEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const thresholdSen = readCurrencySen(ctx.block.values, 'thresholdSen');
  if (thresholdSen === null) {
    return { status: 'requires_input', reason: 'missing_threshold' };
  }
  const percent = readPercentage(ctx.block.values, 'discountPercent');
  const fixed = readCurrencySen(ctx.block.values, 'discountSen');
  const maxDiscount = readCurrencySen(ctx.block.values, 'maxDiscountSen');
  if (percent === null && fixed === null) {
    return { status: 'requires_input', reason: 'missing_discount_definition' };
  }

  // Threshold evaluated on the ORIGINAL value of scenario purchases
  let subtotal = 0;
  for (const [productId, qty] of Object.entries(ctx.scenario.purchasedQuantities)) {
    const product = ctx.products.get(productId);
    if (!product) continue;
    const claimed = ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
    if (claimed) {
      subtotal += product.normalPriceSen * qty;
    }
  }

  const met = subtotal >= thresholdSen;
  ctx.trace.push({
    stage: 8,
    stageKey: 'order_discount',
    blockId: ctx.block.blockId,
    amountSen: thresholdSen,
    subtotalAfterSen: subtotal,
    explanationKey: met ? 'thresholdMet' : 'thresholdNotMet',
  });

  if (!met) {
    return { status: 'not_eligible', reason: 'threshold_not_met' };
  }

  let discountSen = percent !== null ? applyBps(subtotal, percent * 100) : fixed!;
  if (maxDiscount !== null && discountSen > maxDiscount) {
    discountSen = maxDiscount;
    ctx.trace.push({
      stage: 8,
      stageKey: 'order_discount',
      blockId: ctx.block.blockId,
      amountSen: maxDiscount,
      explanationKey: 'discountCapped',
    });
  }
  const firstProduct = Object.keys(ctx.scenario.purchasedQuantities)[0];
  if (firstProduct) {
    ctx.ledger.addDiscount(firstProduct, discountSen);
  }
  ctx.trace.push({
    stage: 8,
    stageKey: 'order_discount',
    blockId: ctx.block.blockId,
    amountSen: discountSen,
    explanationKey: 'thresholdDiscountApplied',
  });
  return { status: 'applied' };
};

/** Buy X Get Y — P02 BOGO, P03 Buy X Free Y. */
export const buyXGetYEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const qualifying = readProductId(ctx.block.values, 'qualifyingProduct');
  const freeProduct = readProductId(ctx.block.values, 'freeProduct');
  const paidUnits = readIntegerQuantity(ctx.block.values, 'paidUnits') ?? 1;
  const freeUnits = readIntegerQuantity(ctx.block.values, 'freeUnits') ?? 1;
  const qualifyingQty = readIntegerQuantity(ctx.block.values, 'qualifyingQuantity');
  const rewardQty = readIntegerQuantity(ctx.block.values, 'rewardQuantity');

  // P02 style: qualifying product bought → same or different free product
  if (qualifying) {
    const purchasedQty = ctx.scenario.purchasedQuantities[qualifying] ?? 0;
    if (purchasedQty < paidUnits) {
      return { status: 'not_eligible', reason: 'insufficient_purchase' };
    }
    const claimed = ctx.ledger.claimPaid(qualifying, purchasedQty, ctx.block.blockId);
    if (!claimed) return { status: 'conflict', reason: 'duplicate_paid_allocation' };
    // Reward: same product (P02) or a different product
    const rewardId = freeProduct ?? qualifying;
    const rewardQuantity = freeUnits;
    ctx.ledger.claimFree(rewardId, rewardQuantity, ctx.block.blockId);
    ctx.trace.push({
      stage: 9,
      stageKey: 'reward',
      blockId: ctx.block.blockId,
      productId: rewardId,
      amountSen: rewardQuantity,
      explanationKey: 'freeUnitGranted',
    });
    return { status: 'applied' };
  }

  // P03 style: qualifyingQuantity of eligible products → rewardQuantity
  if (qualifyingQty !== null && rewardQty !== null) {
    const eligibleIds =
      ((ctx.block.values.qualifyingProducts as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
    const rewardIds =
      ((ctx.block.values.rewardProducts as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
    if (eligibleIds.length === 0 || rewardIds.length === 0) {
      return { status: 'requires_input', reason: 'missing_products' };
    }
    let totalPurchased = 0;
    for (const id of eligibleIds) {
      const qty = ctx.scenario.purchasedQuantities[id] ?? 0;
      if (qty > 0) {
        const claimed = ctx.ledger.claimPaid(id, qty, ctx.block.blockId);
        if (claimed) totalPurchased += qty;
      }
    }
    if (totalPurchased < qualifyingQty) {
      return { status: 'not_eligible', reason: 'insufficient_purchase' };
    }
    ctx.ledger.claimFree(rewardIds[0]!, rewardQty, ctx.block.blockId);
    ctx.trace.push({
      stage: 9,
      stageKey: 'reward',
      blockId: ctx.block.blockId,
      productId: rewardIds[0]!,
      amountSen: rewardQty,
      explanationKey: 'freeUnitGranted',
    });
    return { status: 'applied' };
  }

  return { status: 'requires_input', reason: 'missing_bxy_config' };
};

/** Conditional add-on — P05 Tambah Murah, P22 Upgrade, P23 Cross-sell. */
export const conditionalAddOnEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const baseProduct = readProductId(ctx.block.values, 'baseProduct') ?? readProductId(ctx.block.values, 'qualifyingProduct');
  const addOnProduct =
    readProductId(ctx.block.values, 'addOnProduct') ?? readProductId(ctx.block.values, 'complementaryProduct') ?? readProductId(ctx.block.values, 'upgradedProduct');
  const addOnPrice = readCurrencySen(ctx.block.values, 'addOnPriceSen') ?? readCurrencySen(ctx.block.values, 'additionalPriceSen') ?? readCurrencySen(ctx.block.values, 'specialAddOnPriceSen');

  if (!baseProduct || !addOnProduct) {
    return { status: 'requires_input', reason: 'missing_addon_config' };
  }

  const baseQty = ctx.scenario.purchasedQuantities[baseProduct] ?? 0;
  if (baseQty === 0) {
    return { status: 'not_eligible', reason: 'base_not_purchased' };
  }
  const claimed = ctx.ledger.claimPaid(baseProduct, baseQty, ctx.block.blockId);
  if (!claimed) return { status: 'conflict', reason: 'duplicate_paid_allocation' };

  // Scenario decides whether the add-on is accepted
  const accepted = ctx.scenario.acceptedAddOns?.includes(ctx.block.blockId) ?? false;
  if (!accepted) {
    ctx.trace.push({
      stage: 6,
      stageKey: 'addon',
      blockId: ctx.block.blockId,
      explanationKey: 'addonNotPurchased',
    });
    return { status: 'not_eligible', reason: 'addon_not_accepted' };
  }

  // Add-on purchased at its special price
  const claimedAddOn = ctx.ledger.claimPaid(addOnProduct, 1, ctx.block.blockId);
  if (!claimedAddOn) return { status: 'conflict', reason: 'duplicate_paid_allocation' };
  if (addOnPrice !== null) {
    ctx.ledger.setPriceOverride(addOnProduct, addOnPrice, ctx.block.blockId);
  }
  ctx.trace.push({
    stage: 6,
    stageKey: 'addon',
    blockId: ctx.block.blockId,
    productId: addOnProduct,
    amountSen: addOnPrice ?? undefined,
    explanationKey: 'addonPurchased',
  });
  return { status: 'applied' };
};

/** Free gift — P07. Gift cost counted in full; retail value reported separately. */
export const freeGiftEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const giftProduct = readProductId(ctx.block.values, 'giftProduct');
  const giftQty = readIntegerQuantity(ctx.block.values, 'giftQuantity') ?? 1;
  const threshold = readCurrencySen(ctx.block.values, 'purchaseThresholdSen');

  if (!giftProduct) {
    return { status: 'requires_input', reason: 'missing_gift_config' };
  }

  // Threshold check on current purchases
  if (threshold !== null) {
    let subtotal = 0;
    for (const [productId, qty] of Object.entries(ctx.scenario.purchasedQuantities)) {
      const product = ctx.products.get(productId);
      if (product && ctx.ledger.getEntry(productId).paidQty === 0) {
        const claimed = ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
        if (claimed) subtotal += product.normalPriceSen * qty;
      } else if (ctx.ledger.getEntry(productId).paidQty > 0) {
        subtotal += product?.normalPriceSen ?? 0;
      }
    }
    const met = subtotal >= threshold;
    ctx.trace.push({
      stage: 9,
      stageKey: 'reward',
      blockId: ctx.block.blockId,
      amountSen: threshold,
      subtotalAfterSen: subtotal,
      explanationKey: met ? 'giftThresholdMet' : 'giftThresholdNotMet',
    });
    if (!met) {
      return { status: 'not_eligible', reason: 'threshold_not_met' };
    }
  }

  const claimed = ctx.ledger.claimFree(giftProduct, giftQty, ctx.block.blockId);
  if (!claimed) {
    return { status: 'conflict', reason: 'duplicate_reward' };
  }
  ctx.trace.push({
    stage: 9,
    stageKey: 'reward',
    blockId: ctx.block.blockId,
    productId: giftProduct,
    amountSen: giftQty,
    explanationKey: 'giftGranted',
  });
  return { status: 'applied' };
};

/** Quantity tier price — P06 Beli Banyak. */
export const quantityTierEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const tierPrice = readCurrencySen(ctx.block.values, 'tierPriceSen') ?? readCurrencySen(ctx.block.values, 'groupPriceSen');
  const minQty = readIntegerQuantity(ctx.block.values, 'minimumQuantity') ?? readIntegerQuantity(ctx.block.values, 'minimumQuantity');

  if (tierPrice === null || minQty === null) {
    return { status: 'requires_input', reason: 'missing_tier_config' };
  }

  const canonicalProduct = readProductId(ctx.block.values, 'product');
  const products =
    ((ctx.block.values.products as { type?: string; productIds?: string[] } | undefined)?.productIds ??
      (canonicalProduct ? [canonicalProduct] : []));
  let purchasedQty = 0;
  for (const productId of products) {
    purchasedQty += ctx.scenario.purchasedQuantities[productId] ?? 0;
  }
  if (purchasedQty < minQty) {
    ctx.trace.push({
      stage: 5,
      stageKey: 'quantity_pricing',
      blockId: ctx.block.blockId,
      explanationKey: 'tierNotReached',
    });
    return { status: 'not_eligible', reason: 'tier_not_reached' };
  }
  for (const productId of products) {
    const qty = ctx.scenario.purchasedQuantities[productId] ?? 0;
    if (qty > 0) {
      const claimed = ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
      if (claimed) {
        ctx.ledger.setPriceOverride(productId, tierPrice, ctx.block.blockId);
      }
    }
  }
  ctx.trace.push({
    stage: 5,
    stageKey: 'quantity_pricing',
    blockId: ctx.block.blockId,
    amountSen: tierPrice,
    explanationKey: 'tierPriceApplied',
  });
  return { status: 'applied' };
};

/** Custom bundle selection — P04 Mix&Match, P19 Mystery Bag, P29 Build Set. */
export const customBundleEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const pool =
    ((ctx.block.values.eligiblePool as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
  const packagePrice = readCurrencySen(ctx.block.values, 'packagePriceSen');
  const selectionCount =
    readIntegerQuantity(ctx.block.values, 'selectionCount') ??
    readIntegerQuantity(ctx.block.values, 'requiredPerGroup') ??
    readIntegerQuantity(ctx.block.values, 'minContents');

  if (pool.length === 0 || packagePrice === null) {
    return { status: 'requires_input', reason: 'missing_custom_bundle_config' };
  }

  // Actual selections from the scenario when supplied
  const selections = ctx.scenario.mixAndMatchSelections?.[ctx.block.blockId];
  if (selections && selections.length >= (selectionCount ?? 1)) {
    for (const productId of selections) {
      const claimed = ctx.ledger.claimPaid(productId, 1, ctx.block.blockId);
      if (!claimed) return { status: 'conflict', reason: 'duplicate_paid_allocation' };
    }
    // Package price as a discount on the first selected line
    const normalValue = selections.reduce((sum, id) => sum + (ctx.products.get(id)?.normalPriceSen ?? 0), 0);
    const discount = Math.max(0, normalValue - packagePrice);
    const first = selections[0]!;
    ctx.ledger.addDiscount(first, discount);
    ctx.trace.push({
      stage: 4,
      stageKey: 'price_override',
      blockId: ctx.block.blockId,
      amountSen: packagePrice,
      subtotalAfterSen: packagePrice,
      explanationKey: 'customBundlePriceApplied',
    });
    return { status: 'applied' };
  }

  // No selections: worst-case cost analysis (conservative)
  const costs = pool.map((id) => ctx.products.get(id)?.unitCostSen ?? 0).sort((a, b) => b - a);
  const count = selectionCount ?? 1;
  const worstCost = costs.slice(0, count).reduce((a, b) => a + b, 0);
  const bestCost = [...costs].sort((a, b) => a - b).slice(0, count).reduce((a, b) => a + b, 0);
  if (worstCost > packagePrice) {
    ctx.warnings.push({
      code: 'WORST_CASE_LOSS',
      blockId: ctx.block.blockId,
      severity: 'warning',
      messageKey: 'worstCaseLoss',
    });
  }
  ctx.trace.push({
    stage: 4,
    stageKey: 'price_override',
    blockId: ctx.block.blockId,
    amountSen: packagePrice,
    explanationKey: 'customBundleConditional',
  });
  void bestCost;
  return { status: 'conditional', reason: 'selections_unknown' };
};

/** Deferred rewards — P15 Loyalty, P16 First Purchase, P17 Voucher, P18 Referral, P20 Trial, P21 Sample. */
export const deferredRewardEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  // These promotions never modify the CURRENT transaction revenue, but the
  // scenario purchases still happen at normal prices — claim them as paid
  // lines so the transaction economics remain visible.
  for (const [productId, qty] of Object.entries(ctx.scenario.purchasedQuantities)) {
    if (qty > 0) ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
  }
  // Future cost is conditional exposure, reported via warnings.
  ctx.warnings.push({
    code: 'FUTURE_TRACKING_REQUIRED',
    blockId: ctx.block.blockId,
    severity: 'info',
    messageKey: 'futureTrackingNote',
  });
  ctx.trace.push({
    stage: 9,
    stageKey: 'reward',
    blockId: ctx.block.blockId,
    explanationKey: 'deferredRewardDeferred',
  });
  return { status: 'conditional', reason: 'deferred_cost_not_current' };
};

/** Free sample — P21 Cuba Dulu: pure promotional expenditure. */
export const freeSampleEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const sampleProduct = readProductId(ctx.block.values, 'sampleProduct');
  if (!sampleProduct) {
    return { status: 'requires_input', reason: 'missing_sample_config' };
  }
  // Scenario purchases (if any) still happen at normal prices.
  for (const [productId, qty] of Object.entries(ctx.scenario.purchasedQuantities)) {
    if (qty > 0) ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
  }
  // Sample cost is campaign expenditure, not a sales transaction
  ctx.warnings.push({
    code: 'SAMPLE_EXPENDITURE',
    blockId: ctx.block.blockId,
    severity: 'info',
    messageKey: 'sampleExpenditureNote',
  });
  return { status: 'conditional', reason: 'sample_not_a_sale' };
};

/** Tiered packages — P30 Good-Better-Best. */
export const tieredPackagesEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const tiers = ctx.block.values.packages as
    | { type?: string; tiers?: Array<{ label: string; priceSen: number; items: Array<{ productId: string; quantity: number }> }> }
    | undefined;
  if (!tiers?.tiers || tiers.tiers.length === 0) {
    return { status: 'requires_input', reason: 'missing_tiers' };
  }
  const selectedLabel = ctx.scenario.selectedTier;
  if (!selectedLabel) {
    ctx.warnings.push({
      code: 'TIER_SELECTION_REQUIRED',
      blockId: ctx.block.blockId,
      severity: 'info',
      messageKey: 'tierSelectionRequired',
    });
    return { status: 'requires_input', reason: 'tier_not_selected' };
  }
  const tier = tiers.tiers.find((t) => t.label === selectedLabel);
  if (!tier) {
    return { status: 'not_eligible', reason: 'unknown_tier' };
  }
  for (const item of tier.items) {
    const claimed = ctx.ledger.claimPaid(item.productId, item.quantity, ctx.block.blockId);
    if (!claimed) return { status: 'conflict', reason: 'duplicate_paid_allocation' };
  }
  const normalValue = tier.items.reduce(
    (sum, item) => sum + (ctx.products.get(item.productId)?.normalPriceSen ?? 0) * item.quantity,
    0,
  );
  const discount = Math.max(0, normalValue - tier.priceSen);
  const first = tier.items[0]!;
  ctx.ledger.addDiscount(first.productId, discount);
  ctx.trace.push({
    stage: 4,
    stageKey: 'price_override',
    blockId: ctx.block.blockId,
    amountSen: tier.priceSen,
    explanationKey: 'tierPriceApplied',
  });
  return { status: 'applied' };
};
