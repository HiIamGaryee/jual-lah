import type { Evaluator, EvaluatorContext } from './evaluator.types.js';
import { readProductQuantityList, readCurrencySen } from './evaluator.types.js';

/**
 * Fixed bundle price evaluator — P01 Combo, P12 Family, P13 Couple, P25 Group.
 *
 * The bundle contents are fully defined; the transaction scenario derives
 * from the configuration (one bundle purchased per evaluation).
 */
export const bundleEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const items = readProductQuantityList(ctx.block.values, 'items');
  const bundlePrice = readCurrencySen(ctx.block.values, 'bundlePriceSen') ?? readCurrencySen(ctx.block.values, 'packagePriceSen');
  const extraCost = readCurrencySen(ctx.block.values, 'extraCostSen') ?? 0;

  if (items.length === 0 || bundlePrice === null) {
    return { status: 'requires_input', reason: 'missing_bundle_config' };
  }

  // Claim all items in the ledger with a fixed bundle override per product
  // is not per-product: instead register a bundle-level override by claiming
  // quantities then setting a proportional override is wrong — the ledger's
  // paidRevenue uses unit prices. Bundles set explicit total revenue, so we
  // record the override per item such that total equals bundlePrice:
  // use the FIRST product as the revenue carrier with discount math.
  for (const item of items) {
    const claimed = ctx.ledger.claimPaid(item.productId, item.quantity, ctx.block.blockId);
    if (!claimed) {
      return { status: 'conflict', reason: 'duplicate_paid_allocation' };
    }
  }

  // Compute the bundle's normal value and apply the bundle price as a
  // total discount on the first product line (trace records the override).
  const normalValue = items.reduce((sum, item) => {
    const product = ctx.products.get(item.productId);
    if (!product) return sum;
    return sum + product.normalPriceSen * item.quantity;
  }, 0);

  // Discount = normalValue − bundlePrice, applied via the ledger on product 1
  const discount = Math.max(0, normalValue - bundlePrice);
  const first = items[0]!;
  ctx.ledger.addDiscount(first.productId, discount);

  if (extraCost > 0) {
    ctx.warnings.push({
      code: 'ADDITIONAL_COST',
      blockId: ctx.block.blockId,
      severity: 'info',
      messageKey: 'additionalCostNote',
    });
  }

  ctx.trace.push({
    stage: 4,
    stageKey: 'price_override',
    blockId: ctx.block.blockId,
    amountSen: bundlePrice,
    subtotalAfterSen: bundlePrice,
    explanationKey: 'bundlePriceApplied',
  });

  return { status: 'applied' };
};

/** Fixed unit price evaluator — P09 Happy Hour, P10 Closing, P28 Fixed Price, P27 Limited. */
export const fixedUnitPriceEvaluator: Evaluator = (ctx: EvaluatorContext) => {
  const productIds =
    readProductQuantityList(ctx.block.values, 'products').length > 0
      ? readProductQuantityList(ctx.block.values, 'products').map((i) => i.productId)
      : ((ctx.block.values.products as { type?: string; productIds?: string[] } | undefined)?.productIds ?? []);
  const price = readCurrencySen(ctx.block.values, 'promoPriceSen') ?? readCurrencySen(ctx.block.values, 'priceSen') ?? readCurrencySen(ctx.block.values, 'fixedPriceSen');

  if (productIds.length === 0 || price === null) {
    return { status: 'requires_input', reason: 'missing_price_config' };
  }

  for (const productId of productIds) {
    const qty = ctx.scenario.purchasedQuantities[productId];
    if (!qty) continue; // not purchased in this scenario
    const claimed = ctx.ledger.claimPaid(productId, qty, ctx.block.blockId);
    if (!claimed) return { status: 'conflict', reason: 'duplicate_paid_allocation' };
    const ok = ctx.ledger.setPriceOverride(productId, price, ctx.block.blockId);
    if (!ok) return { status: 'conflict', reason: 'conflicting_price_override' };
  }

  ctx.trace.push({
    stage: 4,
    stageKey: 'price_override',
    blockId: ctx.block.blockId,
    amountSen: price,
    explanationKey: 'fixedPriceApplied',
  });
  return { status: 'applied' };
};
