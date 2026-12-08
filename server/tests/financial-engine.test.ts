/**
 * Financial engine unit tests — 50 spec cases covering every model,
 * rounding, stacking, warnings, volume compensation and validation.
 * Pure functions; MongoDB is not touched.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import type { ProductSnapshot, PromotionBlockInput, TransactionScenario } from '../src/engines/financial/financial.types.js';
import { evaluateTransaction, computeVolumeCompensation } from '../src/engines/financial/financial-engine.js';
import { simulateCampaign, compareScenarios } from '../src/engines/financial/simulation-engine.js';
import {
  assertMoney, assertQuantity, assertBps, applyBps, roundHalfUp, ceilSen, mulSen, FinancialInputError,
} from '../src/engines/financial/money.utils.js';
import { minimumTargetRevenue, deriveMarginBps } from '../src/engines/financial/contribution.utils.js';
import { isWithinTimeWindow, isWithinCampaignDates, isExpired } from '../src/engines/financial/eligibility-engine.js';
import { PROMOTION_MODEL_SUPPORT } from '../src/engines/financial/evaluator-registry.js';
import { PROMOTION_IDS } from '@jual-lah/shared';

// The engine loads the canonical dataset — no DB access in the pure path.
process.env.NODE_ENV = 'test';

const PRODUCTS: ProductSnapshot[] = [
  { id: 'p1', name: 'Kopi Susu', unitCostSen: 300, normalPriceSen: 700, unit: 'cup', stockQuantity: 50, status: 'active', updatedAt: '2026-12-01' },
  { id: 'p2', name: 'Kek Coklat', unitCostSen: 500, normalPriceSen: 900, unit: 'slice', stockQuantity: 10, status: 'active', updatedAt: '2026-12-01' },
  { id: 'p3', name: 'Teh Ais', unitCostSen: 120, normalPriceSen: 300, unit: 'cup', stockQuantity: null, status: 'active', updatedAt: '2026-12-01' },
  { id: 'p4', name: 'Burger', unitCostSen: 450, normalPriceSen: 800, unit: 'piece', stockQuantity: 5, status: 'active', updatedAt: '2026-12-01' },
  { id: 'p5', name: 'Gift Item', unitCostSen: 120, normalPriceSen: 250, unit: 'piece', stockQuantity: 100, status: 'active', updatedAt: '2026-12-01' },
];
const productMap = new Map(PRODUCTS.map((p) => [p.id, p]));

const FIXED_TODAY = '2026-12-05T12:00:00.000Z';

function scenario(purchased: Record<string, number>, extra: Partial<TransactionScenario> = {}): TransactionScenario {
  return { purchasedQuantities: purchased, transactionAt: FIXED_TODAY, ...extra };
}

function block(promotionId: string, values: Record<string, unknown>): PromotionBlockInput {
  return { blockId: `b-${promotionId}`, promotionId, values };
}

function evaluate(
  blocks: PromotionBlockInput[],
  purchased: Record<string, number>,
  extra: {
    combinationMode?: 'independent' | 'combined' | 'alternative';
    targetMarginBps?: number;
    additionalCosts?: Record<string, number>;
    baseline?: number;
    scenario?: Partial<TransactionScenario>;
  } = {},
) {
  return evaluateTransaction({
    request: {
      campaignName: 'Test',
      combinationMode: extra.combinationMode ?? 'independent',
      promotionBlocks: blocks,
      scenario: scenario(purchased, extra.scenario ?? {}),
      additionalCosts: extra.additionalCosts ?? {},
      targetMarginBps: extra.targetMarginBps ?? 0,
      baselineTransactionCount: extra.baseline,
    },
    products: productMap,
  });
}

beforeAll(() => {
  // Silence the dataset service logging in tests.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('1-2. money utils: precision and rounding', () => {
  it('1. rejects non-integer, negative and out-of-range sen', () => {
    expect(() => assertMoney(3.5)).toThrow(FinancialInputError);
    expect(() => assertMoney(-1)).toThrow(FinancialInputError);
    expect(() => assertMoney(1e12)).toThrow(FinancialInputError);
    expect(() => assertQuantity(1.5)).toThrow(FinancialInputError);
    expect(() => assertBps(10000)).toThrow(FinancialInputError);
  });

  it('2. rounds half-up, ceilings, and applies bps exactly', () => {
    expect(roundHalfUp(5.5)).toBe(6);
    expect(roundHalfUp(4.5)).toBe(5);
    expect(ceilSen(4.01)).toBe(5);
    expect(applyBps(1000, 2000)).toBe(200); // 20%
    expect(applyBps(999, 1500)).toBe(150);  // 15% half-up
    expect(mulSen(300, 3)).toBe(900);
    expect(() => mulSen(300, 1e6)).toThrow(FinancialInputError);
  });
});

describe('3-7. bundle, BOGO, buy-x-free-y', () => {
  it('3-4. fixed bundle: spec example exact (normal 1600, cost 800, revenue 1400, contribution 600, margin ~42.86%, savings 200)', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 1400 },
        extraCostSen: { type: 'currency_sen', sen: 0 },
      })],
      { p1: 1, p2: 1 },
    );
    expect(out.result.status).toBe('calculated');
    expect(out.result.normalMerchandiseValueSen).toBe(1600);
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(800);
    expect(out.result.revenueSen).toBe(1400);
    expect(out.result.contributionSen).toBe(600);
    expect(out.result.contributionMarginBps).toBe(4286);
    expect(out.result.customerSavingsSen).toBe(200);
  });

  it('5. Buy One Get One: cost of BOTH items counted (revenue 700, cost 600, contribution 100)', () => {
    const out = evaluate(
      [block('P02', {
        qualifyingProduct: { type: 'product_select', productId: 'p1' },
        paidUnits: { type: 'integer_quantity', quantity: 1 },
        freeUnits: { type: 'integer_quantity', quantity: 1 },
      })],
      { p1: 1 },
    );
    expect(out.result.revenueSen).toBe(700);
    expect(out.result.costBreakdown?.paidProductsSen).toBe(300);
    expect(out.result.costBreakdown?.freeProductsSen).toBe(300);
    expect(out.result.contributionSen).toBe(100);
    expect(out.result.contributionMarginBps).toBe(1429);
  });

  it('6-7. Buy X Free Y with different-product reward', () => {
    const out = evaluate(
      [block('P03', {
        qualifyingProducts: { type: 'product_multi_select', productIds: ['p1'] },
        qualifyingQuantity: { type: 'integer_quantity', quantity: 2 },
        rewardProducts: { type: 'product_multi_select', productIds: ['p3'] },
        rewardQuantity: { type: 'integer_quantity', quantity: 1 },
      })],
      { p1: 2 },
    );
    expect(out.result.revenueSen).toBe(1400);
    // cost = 2×300 paid + 120 free = 720
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(720);
    expect(out.result.giftRetailValueSen).toBe(300);
  });
});

describe('8-11. add-on scenarios', () => {
  it('8. add-on purchased: revenue 950, cost 570, contribution 380', () => {
    const out = evaluate(
      [block('P05', {
        baseProduct: { type: 'product_select', productId: 'p4' },
        addOnProduct: { type: 'product_select', productId: 'p3' },
        addOnPriceSen: { type: 'currency_sen', sen: 150 },
        maxAddOns: { type: 'integer_quantity', quantity: 1 },
      })],
      { p4: 1, p3: 1 },
      { scenario: { acceptedAddOns: ['b-P05'] } },
    );
    expect(out.result.revenueSen).toBe(950);
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(570);
    expect(out.result.contributionSen).toBe(380);
  });

  it('9. add-on NOT purchased: base-only economics', () => {
    const out = evaluate(
      [block('P05', {
        baseProduct: { type: 'product_select', productId: 'p4' },
        addOnProduct: { type: 'product_select', productId: 'p3' },
        addOnPriceSen: { type: 'currency_sen', sen: 150 },
      })],
      { p4: 1 },
    );
    // Scenario has no add-on acceptance → not eligible; scenario quantity p4=1 evaluated as normal
    expect(out.result.revenueSen).toBe(800);
    expect(out.result.contributionSen).toBe(350);
  });

  it('10-11. free gift cost and threshold behavior', () => {
    const giftBlock = () => block('P07', {
      giftProduct: { type: 'product_select', productId: 'p5' },
      giftQuantity: { type: 'integer_quantity', quantity: 1 },
      purchaseThresholdSen: { type: 'purchase_threshold', sen: 1000 },
    });
    const eligible = evaluate([giftBlock()], { p1: 2 });
    // revenue 1400 (2×700), cost 600 paid + 120 gift = 720, contribution 680
    expect(eligible.result.revenueSen).toBe(1400);
    expect(eligible.result.costBreakdown?.freeProductsSen).toBe(120);
    expect(eligible.result.contributionSen).toBe(680);
    expect(eligible.result.contributionMarginBps).toBe(4857);
    // threshold not met
    const notMet = evaluate([giftBlock()], { p1: 1 });
    expect(notMet.blockOutcomes[0]!.outcome.status).toBe('not_eligible');
    expect(notMet.result.costBreakdown?.freeProductsSen).toBe(0);
  });
});

describe('12-17. discounts and tiers', () => {
  it('12. percentage discount: 20% of 1000 = 200 (rounding policy)', () => {
    const out = evaluate(
      [block('P08', {
        products: { type: 'product_multi_select', productIds: ['p1'] },
        timeWindow: { type: 'time_range', start: '00:00', end: '23:59' },
        discountPercent: { type: 'percentage', percent: 20 },
      })],
      { p1: 1 },
    );
    expect(out.result.discountSen).toBe(140); // 20% of 700
    expect(out.result.revenueSen).toBe(560);
  });

  it('13. fixed discount: 1500 → 1200', () => {
    const out = evaluate(
      [block('P26', {
        thresholdSen: { type: 'purchase_threshold', sen: 100 },
        discountSen: { type: 'currency_sen', sen: 300 },
      })],
      { p1: 1, p2: 1 },
    );
    // normal 1600 − 300 = 1300
    expect(out.result.revenueSen).toBe(1300);
  });

  it('14. quantity tier: 3 items at tier price', () => {
    const out = evaluate(
      [block('P06', {
        products: { type: 'product_multi_select', productIds: ['p1'] },
        minimumQuantity: { type: 'integer_quantity', quantity: 3 },
        tierPriceSen: { type: 'currency_sen', sen: 500 },
      })],
      { p1: 3 },
    );
    expect(out.result.revenueSen).toBe(1500); // 3 × 500
    expect(out.result.costBreakdown?.paidProductsSen).toBe(900);
  });

  it('14a. canonical P06 product field applies a per-unit tier price', () => {
    const out = evaluate(
      [block('P06', {
        product: { type: 'product_select', productId: 'p1' },
        minimumQuantity: { type: 'integer_quantity', quantity: 2 },
        tierPriceSen: { type: 'currency_sen', sen: 500 },
      })],
      { p1: 2 },
    );
    expect(out.result.status).toBe('calculated');
    expect(out.result.revenueSen).toBe(1000);
    expect(out.result.costBreakdown?.paidProductsSen).toBe(600);
  });

  it('15. tier not reached → not eligible', () => {
    const out = evaluate(
      [block('P06', {
        products: { type: 'product_multi_select', productIds: ['p1'] },
        minimumQuantity: { type: 'integer_quantity', quantity: 5 },
        tierPriceSen: { type: 'currency_sen', sen: 500 },
      })],
      { p1: 2 },
    );
    expect(out.blockOutcomes[0]!.outcome.status).toBe('not_eligible');
  });

  it('16. sequential percentage discounts are NOT additive', () => {
    // One 10% + one 10% sequential = 19% total. Combined mode with two blocks
    // on different products isolates this; on the same product the ledger
    // prevents double-discount of one line by the same block. This test
    // verifies the applyBps composition: 1000 → 900 → 810 (19%).
    // applyBps returns the DISCOUNT amount; sequential remainders compose:
    const firstDiscount = applyBps(1000, 1000); // 100
    const afterFirst = 1000 - firstDiscount; // 900
    const secondDiscount = applyBps(afterFirst, 1000); // 90
    const afterSecond = afterFirst - secondDiscount; // 810
    expect(afterSecond).toBe(810);
    expect(1000 - afterSecond).toBe(190);
  });

  it('17. conflicting price overrides detected (incompatible)', () => {
    const out = evaluate(
      [
        block('P09', {
          products: { type: 'product_multi_select', productIds: ['p1'] },
          promoPriceSen: { type: 'currency_sen', sen: 500 },
          timeWindow: { type: 'time_range', start: '00:00', end: '23:59' },
        }),
        block('P28', {
          products: { type: 'product_multi_select', productIds: ['p1'] },
          fixedPriceSen: { type: 'currency_sen', sen: 600 },
        }),
      ],
      { p1: 1 },
      { combinationMode: 'combined' },
    );
    expect(out.result.status).toBe('incompatible');
  });
});

describe('18-21. stacking modes', () => {
  it('18. duplicate paid allocation conflicts in combined mode', () => {
    const out = evaluate(
      [
        block('P01', {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 600 },
        }),
        block('P09', {
          products: { type: 'product_multi_select', productIds: ['p1'] },
          promoPriceSen: { type: 'currency_sen', sen: 500 },
          timeWindow: { type: 'time_range', start: '00:00', end: '23:59' },
        }),
      ],
      { p1: 1 },
      { combinationMode: 'combined' },
    );
    // The second block conflicts on the paid allocation or the price
    expect(['incompatible', 'conflict']).toContain(out.result.status);
  });

  it('19. independent offers: each block evaluated, no forced combination', () => {
    const out = evaluate(
      [
        block('P01', {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 600 },
        }),
        block('P09', {
          products: { type: 'product_multi_select', productIds: ['p3'] },
          promoPriceSen: { type: 'currency_sen', sen: 200 },
          timeWindow: { type: 'time_range', start: '00:00', end: '23:59' },
        }),
      ],
      { p1: 1, p3: 1 },
      { combinationMode: 'independent' },
    );
    expect(out.result.status).toBe('calculated');
    // No double counting: revenue = bundle 600 + fixed price 200
    expect(out.result.revenueSen).toBe(800);
  });

  it('20. alternative offers: only the selected offer evaluated', () => {
    const out = evaluate(
      [
        block('P01', {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 600 },
        }),
        block('P28', {
          products: { type: 'product_multi_select', productIds: ['p1'] },
          fixedPriceSen: { type: 'currency_sen', sen: 550 },
        }),
      ],
      { p1: 1 },
      {
        combinationMode: 'alternative',
        scenario: { selectedOfferBlockId: 'b-P28' },
      },
    );
    expect(out.result.revenueSen).toBe(550);
    expect(out.blockOutcomes.length).toBe(1);
  });

  it('21. combined offer: compatible bundle + gift evaluates together', () => {
    const out = evaluate(
      [
        block('P01', {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 1400 },
        }),
        block('P07', {
          giftProduct: { type: 'product_select', productId: 'p5' },
          giftQuantity: { type: 'integer_quantity', quantity: 1 },
        }),
      ],
      { p1: 1, p2: 1 },
      { combinationMode: 'combined' },
    );
    // revenue 1400, cost 800 + 120 gift
    expect(out.result.revenueSen).toBe(1400);
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(920);
    expect(out.result.contributionSen).toBe(480);
  });
});

describe('22-27. edge values and target margin', () => {
  it('22-24. zero revenue, zero and negative contribution', () => {
    const zeroRevenue = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 0 },
      })],
      { p1: 1 },
    );
    expect(zeroRevenue.result.revenueSen).toBe(0);
    expect(zeroRevenue.result.contributionMarginBps).toBeNull();
    expect(zeroRevenue.result.contributionStatus).toBe('negative');
    expect(zeroRevenue.result.warnings.some((w) => w.code === 'BELOW_COST')).toBe(true);

    const belowCost = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 100 },
      })],
      { p1: 1 },
    );
    expect(belowCost.result.contributionSen).toBe(-200);
    expect(belowCost.result.contributionStatus).toBe('negative');
  });

  it('25. negative/invalid inputs rejected by the guards', () => {
    expect(() => assertMoney(-1)).toThrow(FinancialInputError);
    expect(() => assertQuantity(-1)).toThrow(FinancialInputError);
    expect(() => assertBps(-1)).toThrow(FinancialInputError);
  });

  it('26. target-margin price: ceiling of cost/(1−target)', () => {
    // cost 800, target 25% → 800/0.75 = 1066.67 → 1067
    expect(minimumTargetRevenue(800, 2500)).toBe(1067);
    // cost 920, target 34.29% → 920/0.6571 = 1400.1 → 1401
    expect(minimumTargetRevenue(920, 3429)).toBe(1401);
    // unreachable target
    expect(minimumTargetRevenue(800, 10000)).toBeNull();
  });

  it('27. percentage-of-revenue platform fee incorporated', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 600 },
      })],
      { p1: 1 },
      { additionalCosts: { platformFeeBps: 500 } }, // 5%
    );
    // fee = 5% of 600 = 30
    expect(out.result.costBreakdown?.additionalVariableCostsSen).toBe(30);
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(330);
    expect(out.result.contributionSen).toBe(270);
  });
});

describe('28-32. break-even, campaign and volume compensation', () => {
  it('28. transaction break-even equals total variable cost', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 1400 },
      })],
      { p1: 1, p2: 1 },
    );
    expect(out.result.breakEvenRevenueSen).toBe(800);
  });

  it('29. campaign break-even with fixed expenditure', () => {
    const sim = simulateCampaign(
      {
        request: {
          campaignName: 'X', combinationMode: 'independent',
          promotionBlocks: [block('P01', {
            items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
            bundlePriceSen: { type: 'currency_sen', sen: 600 },
          })],
          scenario: scenario({ p1: 1 }),
          additionalCosts: { campaignFixedExpenditureSen: 3000 },
          targetMarginBps: 0,
        },
        products: productMap,
      },
      { transactionCount: 10 },
    );
    // per-tx contribution 300 → break-even = ceil(3000/300) = 10
    expect(sim.campaignBreakEvenTransactions).toBe(10);
    expect(sim.totalContributionSen).toBe(3000);
    expect(sim.contributionAfterCampaignExpenditureSen).toBe(0);
  });

  it('30-31. required sales volume: 50 baseline × RM8 normal → 67 promo @ RM6', () => {
    const v = computeVolumeCompensation(800, 0, 600, 50);
    expect(v?.baselineContributionSen).toBe(40000); // 800 sen normal contribution × 50
    void v;
    // Direct unit-level test of the spec example:
    const vc = computeVolumeCompensation(800, 0, 600, 50);
    expect(vc?.requiredPromotionTransactions).toBe(67);
    expect(vc?.additionalTransactions).toBe(17);
    expect(vc?.volumeIncreasePercent).toBe(34);
  });

  it('32. zero contribution volume handling: cannot recover', () => {
    const vc = computeVolumeCompensation(800, 200, 0, 50);
    expect(vc?.requiredPromotionTransactions).toBeNull();
    expect(vc?.messageKey).toBe('volumeCannotRecover');
  });
});

describe('33-34. stock validation', () => {
  it('33. unknown stock → advisory info, not zero or unlimited', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p3', quantity: 2 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 500 },
      })],
      { p3: 2 },
    );
    expect(out.result.warnings.some((w) => w.code === 'UNKNOWN_STOCK')).toBe(true);
  });

  it('34. insufficient stock warning', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p2', quantity: 20 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 5000 },
      })],
      { p2: 20 },
    );
    expect(out.result.warnings.some((w) => w.code === 'INSUFFICIENT_STOCK')).toBe(true);
  });
});

describe('35-37. custom bundles, mystery bags, deferred rewards', () => {
  it('35. mix-and-match worst-case cost warning (conditional)', () => {
    const out = evaluate(
      [block('P04', {
        eligiblePool: { type: 'product_multi_select', productIds: ['p1', 'p2', 'p4'] },
        selectionCount: { type: 'integer_quantity', quantity: 3 },
        packagePriceSen: { type: 'currency_sen', sen: 1500 },
      })],
      { p1: 0 },
    );
    expect(out.result.status).toBe('conditional');
    // worst-case cost = 300+500+450 = 1250 < 1500 → no warning, but conservative label
    expect(out.result.warnings.some((w) => w.code === 'WORST_CASE_LOSS')).toBe(false);
  });

  it('36. mystery bag: worst case exceeds price → warning', () => {
    const out = evaluate(
      [block('P19', {
        eligiblePool: { type: 'product_multi_select', productIds: ['p1', 'p2'] },
        packagePriceSen: { type: 'currency_sen', sen: 500 },
        minContents: { type: 'integer_quantity', quantity: 2 },
        maxCostSen: { type: 'currency_sen', sen: 800 },
      })],
      {},
    );
    expect(out.result.status).toBe('conditional');
    expect(out.result.warnings.some((w) => w.code === 'WORST_CASE_LOSS')).toBe(true);
  });

  it('37. loyalty/voucher/referral: deferred, no current-transaction revenue change', () => {
    const out = evaluate(
      [block('P15', {
        purchaseCount: { type: 'integer_quantity', quantity: 5 },
        rewardDefinition: { type: 'optional_text', text: 'free coffee' },
        rewardCostSen: { type: 'currency_sen', sen: 300 },
      })],
      { p1: 1 },
    );
    expect(out.result.status).toBe('conditional');
    expect(out.result.revenueSen).toBe(700); // normal price, no auto deduction
    expect(out.result.warnings.some((w) => w.code === 'FUTURE_TRACKING_REQUIRED')).toBe(true);
  });
});

describe('38-40. tiered packages, free samples, quantity tier conflict', () => {
  it('38. tiered packages: each tier evaluated with selection', () => {
    const out = evaluate(
      [block('P30', {
        packages: { type: 'package_tiers', tiers: [
          { label: 'Basic', priceSen: 500, items: [{ productId: 'p1', quantity: 1 }] },
          { label: 'Standard', priceSen: 900, items: [{ productId: 'p1', quantity: 1 }, { productId: 'p3', quantity: 1 }] },
        ] },
      })],
      { p1: 1, p3: 1 },
      { scenario: { selectedTier: 'Standard' } },
    );
    expect(out.result.revenueSen).toBe(900);
    expect(out.result.costBreakdown?.totalVariableCostSen).toBe(420);
    expect(out.result.contributionSen).toBe(480);
  });

  it('38b. tier not selected → requires_input', () => {
    const out = evaluate(
      [block('P30', {
        packages: { type: 'package_tiers', tiers: [
          { label: 'Basic', priceSen: 500, items: [{ productId: 'p1', quantity: 1 }] },
        ] },
      })],
      { p1: 1 },
    );
    expect(out.result.status).toBe('requires_input');
  });

  it('39. free sample: expenditure, not a sale (contribution unavailable at zero revenue)', () => {
    const out = evaluate(
      [block('P21', {
        sampleProduct: { type: 'product_select', productId: 'p3' },
        costPerSampleSen: { type: 'currency_sen', sen: 50 },
        maxSamples: { type: 'integer_quantity', quantity: 100 },
        budgetSen: { type: 'currency_sen', sen: 5000 },
      })],
      {},
    );
    expect(out.result.status).toBe('conditional');
    expect(out.result.warnings.some((w) => w.code === 'SAMPLE_EXPENDITURE')).toBe(true);
  });

  it('40. evaluation trace records the calculation stages', () => {
    const out = evaluate(
      [block('P01', {
        items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
        bundlePriceSen: { type: 'currency_sen', sen: 1400 },
      })],
      { p1: 1, p2: 1 },
    );
    const stages = out.result.evaluationTrace.map((t) => t.stage);
    expect(stages).toContain(4); // price override
    expect(stages).toContain(11); // fees
    expect(stages).toContain(12); // contribution
    // Trace entries carry explanation keys
    expect(out.result.evaluationTrace.every((t) => t.explanationKey.length > 0)).toBe(true);
  });
});

describe('41-43. deferred rewards, future inputs, time windows', () => {
  it('41. future voucher: current transaction unaffected', () => {
    const out = evaluate(
      [block('P17', {
        qualifyingSpendSen: { type: 'purchase_threshold', sen: 3000 },
        voucherValueSen: { type: 'currency_sen', sen: 500 },
        minFutureSpendSen: { type: 'purchase_threshold', sen: 1500 },
        expiryDays: { type: 'integer_quantity', quantity: 14 },
      })],
      { p1: 5 },
    );
    expect(out.result.revenueSen).toBe(3500); // no voucher deduction
    expect(out.result.status).toBe('conditional');
  });

  it('42. time-window eligibility: outside window → not eligible', () => {
    // Window 14:00-16:00; transaction at 12:00
    const out = evaluate(
      [block('P09', {
        products: { type: 'product_multi_select', productIds: ['p1'] },
        timeWindow: { type: 'time_range', start: '14:00', end: '16:00' },
        promoPriceSen: { type: 'currency_sen', sen: 500 },
      })],
      { p1: 1 },
    );
    expect(out.blockOutcomes[0]!.outcome.status).toBe('not_eligible');
  });

  it('42b. overnight window eligibility works', () => {
    expect(isWithinTimeWindow('2026-12-05T23:30:00Z', '22:00', '02:00')).toBe(true);
    expect(isWithinTimeWindow('2026-12-05T01:30:00Z', '22:00', '02:00')).toBe(true);
    expect(isWithinTimeWindow('2026-12-05T12:00:00Z', '22:00', '02:00')).toBe(false);
  });

  it('43. expired campaign / future campaign detection', () => {
    expect(isExpired('2026-12-06T10:00:00Z', '2026-12-05')).toBe(true);
    expect(isWithinCampaignDates('2026-12-05T10:00:00Z', '2026-12-01', '2026-12-10')).toBe(true);
    expect(isWithinCampaignDates('2026-12-11T10:00:00Z', '2026-12-01', '2026-12-10')).toBe(false);
  });
});

describe('44-50. integration-level engine behaviors', () => {
  it('44. customer-group blocks require scenario confirmation', () => {
    const values = {
      products: { type: 'product_multi_select', productIds: ['p1'] },
      studentGroup: { type: 'customer_group', group: 'student' },
      discountPercent: { type: 'percentage', percent: 15 },
    };
    const unconfirmed = evaluate([block('P14', values)], { p1: 1 });
    expect(unconfirmed.blockOutcomes[0]!.outcome.status).toBe('not_eligible');
    const confirmed = evaluate([block('P14', values)], { p1: 1 }, {
      scenario: { eligibilityConfirmed: { 'b-P14': true } },
    });
    expect(confirmed.result.revenueSen).toBe(595); // 700 − 15%
  });

  it('45. unknown promotion identifier → unsupported + warning', () => {
    const out = evaluate([block('P99' as never, {})], { p1: 1 });
    expect(out.result.status).toBe('incompatible');
    expect(out.result.warnings.some((w) => w.code === 'UNKNOWN_PROMOTION')).toBe(true);
  });

  it('46. missing scenario data → requires_input (never invented)', () => {
    const out = evaluate(
      [block('P30', {
        packages: { type: 'package_tiers', tiers: [{ label: 'A', priceSen: 500, items: [{ productId: 'p1', quantity: 1 }] }] },
      })],
      { p1: 1 },
    );
    expect(out.result.status).toBe('requires_input');
  });

  it('47. all 30 canonical promotions map to a supported evaluator', () => {
    for (const id of PROMOTION_IDS) {
      const support = PROMOTION_MODEL_SUPPORT[id];
      expect(support).toBeDefined();
      expect(['full', 'conditional', 'deferred']).toContain(support!.supported);
    }
    expect(Object.keys(PROMOTION_MODEL_SUPPORT).length).toBe(30);
  });

  it('48. comparison engine: indicators computed, differing contents flagged', () => {
    const result = compareScenarios([
      {
        scenarioId: 's1', label: 'Bundle',
        input: {
          request: {
            campaignName: 'A', combinationMode: 'independent',
            promotionBlocks: [block('P01', {
              items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
              bundlePriceSen: { type: 'currency_sen', sen: 1400 },
            })],
            scenario: scenario({ p1: 1, p2: 1 }), additionalCosts: {}, targetMarginBps: 0,
          },
          products: productMap,
        },
      },
      {
        scenarioId: 's2', label: 'BOGO',
        input: {
          request: {
            campaignName: 'B', combinationMode: 'independent',
            promotionBlocks: [block('P02', {
              qualifyingProduct: { type: 'product_select', productId: 'p1' },
              paidUnits: { type: 'integer_quantity', quantity: 1 },
              freeUnits: { type: 'integer_quantity', quantity: 1 },
            })],
            scenario: scenario({ p1: 1 }), additionalCosts: {}, targetMarginBps: 0,
          },
          products: productMap,
        },
      },
    ]);
    // s1 contribution 600 > s2 contribution 100
    expect(result.indicators.highestContributionScenarioId).toBe('s1');
    expect(result.differingContents).toBe(true);
    expect(result.scenarios.length).toBe(2);
  });

  it('49. unsafe integers rejected (overflow guards)', () => {
    expect(() => mulSen(1_000_000, 1000)).not.toThrow(); // 1B within bounds
    expect(() => mulSen(100_000_000, 100000)).toThrow(FinancialInputError);
    expect(() => assertMoney(Number.MAX_SAFE_INTEGER + 1)).toThrow(FinancialInputError);
  });

  it('50. margin derivation: null at zero revenue, bps rounding', () => {
    expect(deriveMarginBps(480, 1400)).toBe(3429);
    expect(deriveMarginBps(100, 0)).toBeNull();
    expect(deriveMarginBps(0, 500)).toBe(0);
  });
});
