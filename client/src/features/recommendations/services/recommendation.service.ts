import { generateRecommendations, validateKnowledge, type RecommendationContext, type RecommendationCandidate } from '@jual-lah/shared/intelligence';
import type { PromotionDataset } from '@jual-lah/shared';
import type { ProductSnapshot } from '@jual-lah/shared/financial';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { knowledgeService } from '@/features/knowledge/services/knowledge.service';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { builderDraftStore, draftSchema } from '@/features/builder/hooks/useBuilderDraftStore';
import { detectConflicts } from '@/features/builder/utils/builder-completeness';
import type { CampaignDraft, FieldValue } from '@/features/builder/types/builder.types';

export const recommendationService = {
  async generate(context: RecommendationContext) {
    const [library, psychology, mappings, references, rules] = await Promise.all([
      fetchPromotionLibrary(), knowledgeService.getPsychologyPrinciples(), knowledgeService.getPromotionPsychologyMappings(),
      knowledgeService.getBusinessReferences(), knowledgeService.getCandidateRules(),
    ]);
    const promotions: PromotionDataset = { schemaVersion: library.meta.schemaVersion, datasetVersion: library.meta.datasetVersion, promotions: library.promotions };
    const knowledge = { promotions, psychology, mappings, references, rules };
    validateKnowledge(knowledge);
    const products: ProductSnapshot[] = localProductsRepository.getProductsByIds(context.selectedProductIds).map((product) => ({
      id: product.id, name: product.name, category: product.category, unitCostSen: product.costPriceSen, normalPriceSen: product.sellingPriceSen,
      unit: product.unit, stockQuantity: product.stockQuantity, status: product.status, updatedAt: product.updatedAt,
    }));
    return generateRecommendations(context, products, knowledge);
  },
  async transferToBuilder(candidate: RecommendationCandidate, mode: 'add' | 'replace', context: RecommendationContext): Promise<void> {
    if (!candidate.request || candidate.classification === 'excluded' || candidate.classification === 'requires_input' || candidate.classification === 'unsupported') throw new Error('CANDIDATE_NOT_ACTIONABLE');
    const refreshed = await this.generate(context);
    const currentCandidate = refreshed.candidates.find((item) => item.id === candidate.id);
    if (!currentCandidate || JSON.stringify(currentCandidate.financialResult) !== JSON.stringify(candidate.financialResult)) throw new Error('RECOMMENDATION_OUTDATED');
    const current = builderDraftStore.get();
    if (builderDraftStore.getStatus() === 'invalid') throw new Error('DRAFT_DATA_INVALID');
    const [library, products] = await Promise.all([fetchPromotionLibrary(), Promise.resolve(localProductsRepository.getProductsByIds(candidate.productIds))]);
    if (products.length !== candidate.productIds.length || products.some((item) => item.status !== 'active')) throw new Error('PRODUCT_CHANGED');
    const blocks = candidate.request.promotionBlocks.map((block) => ({ blockId: `blk-${crypto.randomUUID()}`, promotionId: block.promotionId as CampaignDraft['blocks'][number]['promotionId'], datasetVersion: library.meta.datasetVersion, values: block.values as Record<string, FieldValue> }));
    if (mode === 'add') {
      const previousIds = new Set(current.blocks.flatMap((block) => Object.values(block.values).flatMap((value) => {
        if (value.type === 'product_select') return value.productId ? [value.productId] : [];
        if (value.type === 'product_multi_select') return value.productIds;
        if (value.type === 'product_quantity_list') return value.items.map((item) => item.productId);
        return [];
      })));
      if (candidate.productIds.some((id) => previousIds.has(id))) throw new Error('INCOMPATIBLE_DRAFT');
    }
    const next: CampaignDraft = mode === 'replace' ? {
      schemaVersion: 1, name: '', goal: context.primarySalesGoal, description: '', period: null,
      combinationMode: blocks.length > 1 ? 'combined' : 'independent', blocks,
    } : {
      ...current, goal: current.goal ?? context.primarySalesGoal, combinationMode: current.blocks.length || blocks.length > 1 ? 'combined' : current.combinationMode,
      blocks: [...current.blocks, ...blocks],
    };
    if (!draftSchema.safeParse(next).success) throw new Error('INVALID_DRAFT_TRANSFER');
    const conflicts = detectConflicts(next, new Map(library.promotions.map((item) => [item.id, item])));
    if (conflicts.some((item) => item.level === 'error' || item.messageKey === 'notStackableCombined')) throw new Error('INCOMPATIBLE_DRAFT');
    builderDraftStore.set(next);
    if (!builderDraftStore.flush()) throw new Error('DRAFT_SAVE_FAILED');
  },
};
