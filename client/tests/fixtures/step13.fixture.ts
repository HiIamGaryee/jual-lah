import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { profitService } from '@/features/profit/services/profit.service';
import type { CampaignDraft } from '@/features/builder/types/builder.types';
import { savedPromotionsRepository as repo } from '@/features/saved-promotions/saved-promotions.repository';
import { buildSavedPromotionInput } from '@/features/saved-promotions/saved-promotions.service';

/** Synthetic Step 13 regression fixture — isolated jsdom storage only. */
function seedProducts() {
  const nasi = localProductsRepository.createProduct({ name: 'Nasi Lemak', category: 'food', costPriceSen: 250, sellingPriceSen: 500, unit: 'unit', stockQuantity: null, description: null });
  const teh = localProductsRepository.createProduct({ name: 'Teh Ais', category: 'beverage', costPriceSen: 80, sellingPriceSen: 250, unit: 'cup', stockQuantity: null, description: null });
  return { nasi, teh };
}

function comboDraft(nasiId: string, tehId: string): CampaignDraft {
  return {
    schemaVersion: 1, name: 'Combo Pagi', goal: 'increase_sales_volume', description: 'Sarapan jimat', period: { start: '2026-12-10', end: '2026-12-20' }, combinationMode: 'independent',
    blocks: [{ blockId: 'blk-1', promotionId: 'P01', datasetVersion: 'test', values: {
      items: { type: 'product_quantity_list', items: [{ productId: nasiId, quantity: 1 }, { productId: tehId, quantity: 1 }] },
      bundlePriceSen: { type: 'currency_sen', sen: 650 },
    } }],
  };
}

export async function saveCombo(status: 'draft' | 'ready' = 'ready') {
  const { nasi, teh } = seedProducts();
  const draft = comboDraft(nasi.id, teh.id);
  const quantities = { [nasi.id]: 1, [teh.id]: 1 };
  const response = await profitService.evaluate({ campaignName: draft.name, combinationMode: 'independent', promotionBlocks: [{ blockId: 'blk-1', promotionId: 'P01', values: draft.blocks[0]!.values }], scenario: { purchasedQuantities: quantities }, additionalCosts: {}, targetMarginBps: 2500 });
  const input = buildSavedPromotionInput(draft, { scenario: { evaluatedBlockIds: ['blk-1'], purchasedQuantities: quantities, acceptedAddOns: [], eligibilityConfirmed: {} }, targetMarginBps: 2500, baselineTransactionCount: null, result: response.result }, 'test');
  const record = repo.createSavedPromotion({ ...input, campaignName: draft.name, campaignDescription: draft.description, campaignPeriod: draft.period, status });
  return { record, nasi, teh, draft, response };
}

