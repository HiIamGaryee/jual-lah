import type { ValidatedAiRecommendation } from './response-validator.js';
import type { RecommendationOutput } from '../intelligence/recommendation-engine.js';

export interface PosterTransfer {
  promotionTitle: string; customerFacingDescription: string; selectedProductNames: string[];
  validatedPromotionPriceSen: number | null; normalMerchandiseValueSen: number | null;
  verifiedCustomerSavingsSen: number | null; offerConditions: string[];
  campaignPeriod: null; preferredLanguage: 'ms' | 'en' | 'zh';
}

export function buildPosterTransfer(item: ValidatedAiRecommendation, output: RecommendationOutput): PosterTransfer {
  const productNames = new Map(output.productSnapshots.map((product) => [product.id, product.name]));
  return {
    promotionTitle: item.narrative.title, customerFacingDescription: item.narrative.customerFacingCopy,
    selectedProductNames: item.candidate.productIds.map((id) => productNames.get(id)).filter((name): name is string => Boolean(name)),
    validatedPromotionPriceSen: item.currentFinancialResult.revenueSen,
    normalMerchandiseValueSen: item.currentFinancialResult.normalMerchandiseValueSen,
    verifiedCustomerSavingsSen: item.currentFinancialResult.customerSavingsSen,
    offerConditions: item.narrative.offerConditions, campaignPeriod: null,
    preferredLanguage: output.merchantContext.preferredLanguage,
  };
}
