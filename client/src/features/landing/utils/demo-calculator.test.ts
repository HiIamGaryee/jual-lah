import { describe, it, expect } from 'vitest';
import { calculateDemo } from './demo-calculator';

const sel = (id: string, quantity: number) => ({ productId: id, quantity });
const ids = { nl: 'nasi-lemak', ta: 'teh-ais', kp: 'karipap' };

/** Spec default: Nasi Lemak ×1 + Teh Ais ×1, promo RM6.50, no extra cost, 0% target. */
const DEFAULT_INPUT = {
  selections: [sel(ids.nl, 1), sel(ids.ta, 1), sel(ids.kp, 0)],
  promoPriceSen: 650,
  extraCostSen: 0,
  targetMarginPercent: 0,
};

describe('calculateDemo — spec default example', () => {
  it('produces the documented Nasi Lemak + Teh Ais figures', () => {
    const r = calculateDemo(DEFAULT_INPUT);
    expect(r.originalPriceSen).toBe(750); // RM7.50
    expect(r.totalCostSen).toBe(330); // RM3.30
    expect(r.promoPriceSen).toBe(650); // RM6.50
    expect(r.contributionSen).toBe(320); // RM3.20
    expect(r.marginPercent).toBeCloseTo(49.2, 1);
    expect(r.savingsSen).toBe(100); // RM1.00
    expect(r.breakEvenSen).toBe(330);
    expect(r.status).toBe('on-target');
  });
});

describe('quantities and extra costs', () => {
  it('handles multiple quantities', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, selections: [sel(ids.nl, 2), sel(ids.ta, 3)] });
    expect(r.originalPriceSen).toBe(500 * 2 + 250 * 3);
    expect(r.productCostSen).toBe(250 * 2 + 80 * 3);
  });

  it('adds packaging cost to total cost', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, extraCostSen: 50 });
    expect(r.totalCostSen).toBe(380);
    expect(r.contributionSen).toBe(270);
  });

  it('treats zero additional costs correctly', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, extraCostSen: 0 });
    expect(r.extraCostSen).toBe(0);
    expect(r.totalCostSen).toBe(r.productCostSen);
  });
});

describe('edge cases', () => {
  it('reports no-selection when all quantities are zero', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, selections: [sel(ids.nl, 0), sel(ids.ta, 0)] });
    expect(r.hasSelection).toBe(false);
    expect(r.status).toBe('no-selection');
    expect(r.originalPriceSen).toBe(0);
  });

  it('handles zero promotional price safely (no division by zero)', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, promoPriceSen: 0 });
    expect(r.marginPercent).toBeNull();
    expect(r.contributionSen).toBe(-330);
    expect(r.status).toBe('below-cost');
  });

  it('flags below-cost promotions', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, promoPriceSen: 300 });
    expect(r.contributionSen).toBe(-30);
    expect(r.status).toBe('below-cost');
  });

  it('flags below-target margin', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, promoPriceSen: 400, targetMarginPercent: 30 });
    // margin = 70/400 = 17.5% < 30%
    expect(r.marginPercent).toBe(17.5);
    expect(r.status).toBe('below-target');
  });

  it('computes target price with ceil to next sen', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, targetMarginPercent: 50 });
    // 330 / 0.5 = 660 exactly
    expect(r.targetPriceSen).toBe(660);
    const r2 = calculateDemo({ ...DEFAULT_INPUT, targetMarginPercent: 40 });
    // 330 / 0.6 = 550 exactly
    expect(r2.targetPriceSen).toBe(550);
    const r3 = calculateDemo({ ...DEFAULT_INPUT, targetMarginPercent: 33 });
    // 330 / 0.67 = 492.53... → 493
    expect(r3.targetPriceSen).toBe(493);
  });

  it('clamps invalid quantities and percentages', () => {
    const r = calculateDemo({
      selections: [sel(ids.nl, -5), sel(ids.ta, 1.5), sel(ids.kp, 999)],
      promoPriceSen: -100,
      extraCostSen: -50,
      targetMarginPercent: 250,
    });
    // karipap 999 → 99; negative and fractional quantities dropped
    expect(r.productCostSen).toBe(50 * 99);
    expect(r.promoPriceSen).toBe(0);
    expect(r.extraCostSen).toBe(0);
    expect(r.targetPriceSen).not.toBeNull();
  });

  it('ignores unknown product ids', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, selections: [sel('ghost', 2), sel(ids.nl, 1)] });
    expect(r.productCostSen).toBe(250);
  });

  it('shows negative savings when promo price exceeds the normal price', () => {
    const r = calculateDemo({ ...DEFAULT_INPUT, promoPriceSen: 800 });
    expect(r.savingsSen).toBe(-50);
  });
});
