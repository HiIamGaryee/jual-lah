import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localProductsRepository as products } from '../src/features/products/repositories/local-products.repository';
import { profitService, type EvaluateRequestPayload } from '../src/features/profit/services/profit.service';
import { purchasedQuantities } from '../src/features/builder/utils/purchased-quantities';
import { computeVolumeCompensation, minimumTargetRevenue } from '@jual-lah/shared/financial';
import rawDataset from './fixtures/promotions.fixture.json';
import type { PromotionDefinition } from '@jual-lah/shared';
import { builderDraftStore } from '../src/features/builder/hooks/useBuilderDraftStore';

vi.mock('../src/features/promotions/services/promotion-knowledge.service', () => ({
  fetchPromotionLibrary: vi.fn(async () => ({ promotions: rawDataset.promotions as PromotionDefinition[], meta: { schemaVersion: 1, datasetVersion: rawDataset.datasetVersion, promotionCount: 30 } })),
}));

const make = (name: string, costPriceSen: number, sellingPriceSen: number) => products.createProduct({ name, category: 'food', costPriceSen, sellingPriceSen, unit: 'piece', description: null, stockQuantity: 100 });
let nasi: string;
let teh: string;
let gift: string;
let base: EvaluateRequestPayload;

beforeEach(() => {
  localStorage.clear();
  nasi = make('Nasi Lemak', 250, 500).id;
  teh = make('Teh Ais', 80, 250).id;
  gift = make('Karipap', 50, 100).id;
  base = {
    campaignName: 'Combo', combinationMode: 'independent',
    promotionBlocks: [{ blockId: 'bundle', promotionId: 'P01', values: { items: { type: 'product_quantity_list', items: [{ productId: nasi, quantity: 1 }, { productId: teh, quantity: 1 }] }, bundlePriceSen: { type: 'currency_sen', sen: 650 } } }],
    scenario: { purchasedQuantities: { [nasi]: 1, [teh]: 1 } }, additionalCosts: {}, targetMarginBps: 3000, baselineTransactionCount: 50,
  };
});

describe('local financial workflow', () => {
  it('evaluates a bundle and a combined free gift using current local costs', async () => {
    const network = vi.spyOn(globalThis, 'fetch');
    const bundle = await profitService.evaluate(base);
    expect(bundle.result).toMatchObject({ normalMerchandiseValueSen: 750, revenueSen: 650, contributionSen: 320, customerSavingsSen: 100 });
    expect(bundle.result.costBreakdown?.totalVariableCostSen).toBe(330);
    expect(bundle.result.contributionMarginBps).toBe(4923);
    const giftBlock = { blockId: 'gift', promotionId: 'P07', values: { giftProduct: { type: 'product_select', productId: gift }, giftQuantity: { type: 'integer_quantity', quantity: 1 }, purchaseThresholdSen: { type: 'purchase_threshold', sen: 0 } } };
    const combined = { ...base, combinationMode: 'combined' as const, promotionBlocks: [...base.promotionBlocks, giftBlock] };
    expect(purchasedQuantities(combined.promotionBlocks as never)).toEqual({ [nasi]: 1, [teh]: 1 });
    const result = await profitService.evaluate(combined);
    expect(result.result).toMatchObject({ revenueSen: 650, contributionSen: 270 });
    expect(result.result.costBreakdown?.totalVariableCostSen).toBe(380);
    expect(result.result.contributionMarginBps).toBe(4154);
    const comparison = await profitService.compare([{ scenarioId: 'bundle', label: 'Bundle', request: base }, { scenarioId: 'gift', label: 'Gift', request: combined }]);
    expect(comparison.scenarios).toHaveLength(2);
    expect(comparison.scenarios[1]?.result.contributionSen).toBe(270);
    const simulated = await profitService.simulate({ ...combined, simulationInputs: { transactionCount: 2 } });
    expect(simulated.productQuantitiesRequired).toContainEqual({ productId: gift, quantity: 2 });
    builderDraftStore.clear();
    builderDraftStore.set({ schemaVersion: 1, name: 'Combo', goal: 'increase_sales_volume', description: '', period: null, combinationMode: 'combined', blocks: combined.promotionBlocks.map((block) => ({ ...block, promotionId: block.promotionId as 'P01' | 'P07', datasetVersion: 'test', values: block.values as never })) });
    expect(builderDraftStore.flush()).toBe(true);
    builderDraftStore.reload();
    expect(builderDraftStore.get().blocks).toHaveLength(2);
    expect(network).not.toHaveBeenCalled();
    network.mockRestore();
  });

  it('uses updated product prices, discounts, loss, target margin and volume math', async () => {
    const discount = { ...base, combinationMode: 'combined' as const, promotionBlocks: [...base.promotionBlocks, { blockId: 'discount', promotionId: 'P08', values: { products: { type: 'product_multi_select', productIds: [nasi, teh] }, discountPercent: { type: 'percentage', percent: 10 } } }] };
    const discounted = await profitService.evaluate(discount);
    expect(discounted.result.revenueSen).toBe(585);
    expect(discounted.result.contributionSen).toBe(255);
    expect(discounted.result.contributionMarginBps).toBe(4359);
    expect(minimumTargetRevenue(330, 3000)).toBe(472);
    expect(computeVolumeCompensation(750, 330, 320, 50)?.requiredPromotionTransactions).toBe(66);
    expect(computeVolumeCompensation(750, 330, 320, 50)?.additionalTransactions).toBe(16);
    base.promotionBlocks[0]!.values.bundlePriceSen = { type: 'currency_sen', sen: 300 };
    expect((await profitService.evaluate(base)).result.contributionSen).toBe(-30);
    base.promotionBlocks[0]!.values.bundlePriceSen = { type: 'currency_sen', sen: 650 };
    products.updateProduct(nasi, { costPriceSen: 300 });
    expect((await profitService.evaluate(base)).result.contributionSen).toBe(270);
    base.promotionBlocks[0]!.values.bundlePriceSen = { type: 'currency_sen', sen: 300 };
    expect((await profitService.evaluate(base)).result.contributionSen).toBe(-80);
  });

  it('calculates buy one get one and merchant-entered campaign simulation', async () => {
    const coffee = make('Coffee', 300, 700).id;
    const bogo = await profitService.evaluate({
      ...base,
      promotionBlocks: [{ blockId: 'bogo', promotionId: 'P02', values: { qualifyingProduct: { type: 'product_select', productId: coffee }, paidUnits: { type: 'integer_quantity', quantity: 1 }, freeUnits: { type: 'integer_quantity', quantity: 1 } } }],
      scenario: { purchasedQuantities: { [coffee]: 1 } },
    });
    expect(bogo.result).toMatchObject({ revenueSen: 700, contributionSen: 100 });
    expect(bogo.result.costBreakdown).toMatchObject({ paidProductsSen: 300, freeProductsSen: 300, totalVariableCostSen: 600 });
    expect(bogo.result.contributionMarginBps).toBe(1429);
    const simulation = await profitService.simulate({ ...base, additionalCosts: { campaignFixedExpenditureSen: 1000 }, simulationInputs: { transactionCount: 10 } });
    expect(simulation).toMatchObject({ scenarioRevenueSen: 6500, totalContributionSen: 3200, contributionAfterCampaignExpenditureSen: 2200 });
  });

  it('rejects malformed money and missing or archived local products', async () => {
    base.promotionBlocks[0]!.values.bundlePriceSen = { type: 'currency_sen', sen: Number.MAX_SAFE_INTEGER };
    await expect(profitService.evaluate(base)).rejects.toThrow();
    base.promotionBlocks[0]!.values.bundlePriceSen = { type: 'currency_sen', sen: 650 };
    products.archiveProduct(teh);
    await expect(profitService.evaluate(base)).rejects.toThrow('PRODUCT_ARCHIVED');
    products.deleteProduct(teh);
    await expect(profitService.evaluate(base)).rejects.toThrow('PRODUCT_NOT_FOUND');
  });

  it('calculates a selected package tier from local product snapshots', async () => {
    const tiers = { type: 'package_tiers', tiers: [{ label: 'Best', priceSen: 650, items: [{ productId: nasi, quantity: 1 }, { productId: teh, quantity: 1 }] }] };
    const request: EvaluateRequestPayload = { ...base, promotionBlocks: [{ blockId: 'tier', promotionId: 'P30', values: { packages: tiers } }], scenario: { purchasedQuantities: { [nasi]: 1, [teh]: 1 }, selectedTier: 'Best' } };
    expect((await profitService.evaluate(request)).result.contributionSen).toBe(320);
    expect(purchasedQuantities([{ blockId: 'tier', promotionId: 'P30', datasetVersion: 'test', values: { packages: tiers } } as never], 'Best')).toEqual({ [nasi]: 1, [teh]: 1 });
    await expect(profitService.evaluate({ ...request, scenario: { purchasedQuantities: {} } })).resolves.toMatchObject({ result: { status: 'requires_input' } });
  });
});
