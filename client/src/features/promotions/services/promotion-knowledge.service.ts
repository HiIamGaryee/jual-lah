import type { PromotionDefinition, SalesGoalId, PromotionCategoryId } from '@jual-lah/shared';
import { promotionDatasetSchema } from '../schemas/promotion-knowledge.schema';
import { loadStaticJson } from '@/services/json.service';

export interface PromotionListResponse {
  promotions: PromotionDefinition[];
  meta: {
    schemaVersion: number;
    datasetVersion: string;
    promotionCount: number;
    categoryIds: PromotionCategoryId[];
    salesGoalIds: SalesGoalId[];
  };
}

export async function fetchPromotionLibrary(_accessToken?: string): Promise<PromotionListResponse> {
  const data = await loadStaticJson('/data/promotions.json', promotionDatasetSchema);
  return {
    promotions: data.promotions,
    meta: {
      schemaVersion: data.schemaVersion,
      datasetVersion: data.datasetVersion,
      promotionCount: data.promotions.length,
      categoryIds: [...new Set(data.promotions.flatMap((p) => p.categoryIds))],
      salesGoalIds: [...new Set(data.promotions.flatMap((p) => p.salesGoalIds))],
    },
  };
}

export async function fetchPromotionById(_accessToken: string, id: string): Promise<PromotionDefinition> {
  const { promotions } = await fetchPromotionLibrary();
  const found = promotions.find((p) => p.id === id);
  if (!found) throw new Error('PROMOTION_NOT_FOUND');
  return found;
}

export async function fetchPromotionBySlug(slug: string): Promise<PromotionDefinition | null> {
  const { promotions } = await fetchPromotionLibrary();
  return promotions.find((p) => p.slug === slug) ?? null;
}
