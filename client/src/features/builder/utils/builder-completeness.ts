import type { PromotionDefinition } from '@jual-lah/shared';
import type {
  BlockId, CampaignDraft, ConflictWarning, PromotionBlock, BlockCompleteness, CampaignTransferPayload,
} from '../types/builder.types';
import { validateBlockFields } from '../schemas/builder.schema';
import { visibleFieldKeys } from './field-dependencies';

/**
 * Preliminary configuration-level conflict detection (NO financial judgments).
 * Warnings identify the issue and affected block ids.
 */
export function detectConflicts(
  draft: CampaignDraft,
  definitions: Map<string, PromotionDefinition>,
): ConflictWarning[] {
  const warnings: ConflictWarning[] = [];

  // Empty product selections / zero reward quantities inside blocks
  for (const block of draft.blocks) {
    const def = definitions.get(block.promotionId);
    if (!def) continue;
    for (const [key, value] of Object.entries(block.values)) {
      if (value.type === 'product_quantity_list' && value.items.length === 0) {
        warnings.push({ level: 'error', messageKey: 'emptySelection', blockIds: [block.blockId] });
      }
      if (value.type === 'integer_quantity' && value.quantity === 0) {
        warnings.push({ level: 'error', messageKey: 'zeroQuantity', blockIds: [block.blockId] });
      }
      void key;
    }
  }

  // Same product in two fixed-price promotions (conflicting prices)
  const fixedPriceByProduct = new Map<string, { blockId: BlockId; priceSen: number }[]>();
  for (const block of draft.blocks) {
    const def = definitions.get(block.promotionId);
    if (!def || def.financialModel !== 'fixed_unit_price') continue;
    const products = collectProductIds(block);
    const priceField = Object.values(block.values).find((v) => v.type === 'currency_sen');
    if (!priceField || priceField.type !== 'currency_sen' || priceField.sen === null) continue;
    for (const productId of products) {
      const entry = { blockId: block.blockId, priceSen: priceField.sen };
      const list = fixedPriceByProduct.get(productId) ?? [];
      list.push(entry);
      fixedPriceByProduct.set(productId, list);
    }
  }
  for (const [productId, entries] of fixedPriceByProduct) {
    const distinctPrices = new Set(entries.map((e) => e.priceSen));
    if (entries.length > 1 && distinctPrices.size > 1) {
      warnings.push({
        level: 'error',
        messageKey: 'conflictingPrices',
        blockIds: entries.map((e) => e.blockId),
      });
    }
    void productId;
  }

  // Duplicate discount rules on the same product (duplicate_discount flag)
  const discountBlocksByProduct = new Map<string, BlockId[]>();
  for (const block of draft.blocks) {
    const def = definitions.get(block.promotionId);
    if (!def || !def.riskFlags.includes('duplicate_discount')) continue;
    for (const productId of collectProductIds(block)) {
      const list = discountBlocksByProduct.get(productId) ?? [];
      list.push(block.blockId);
      discountBlocksByProduct.set(productId, list);
    }
  }
  for (const [productId, blockIds] of discountBlocksByProduct) {
    if (blockIds.length > 1) {
      warnings.push({ level: 'warning', messageKey: 'duplicateDiscount', blockIds });
    }
    void productId;
  }

  // Combined mode + non-stackable promotions
  if (draft.combinationMode === 'combined') {
    const nonStackable = draft.blocks
      .filter((b) => definitions.get(b.promotionId)?.compatibility.stackingPolicy === 'not_stackable')
      .map((b) => b.blockId);
    if (nonStackable.length > 0) {
      warnings.push({ level: 'warning', messageKey: 'notStackableCombined', blockIds: nonStackable });
    }
    if (draft.blocks.length > 1) {
      warnings.push({ level: 'info', messageKey: 'requiresReview', blockIds: draft.blocks.map((b) => b.blockId) });
    }
  }

  // Campaign period outside a block's own date range
  if (draft.period) {
    for (const block of draft.blocks) {
      for (const value of Object.values(block.values)) {
        if (value.type === 'date_range' && value.start && value.end) {
          if (value.start < draft.period.start || value.end > draft.period.end) {
            warnings.push({ level: 'warning', messageKey: 'dateOutsideCampaign', blockIds: [block.blockId] });
          }
        }
      }
    }
  }

  return warnings;
}

function collectProductIds(block: PromotionBlock): string[] {
  const ids: string[] = [];
  for (const value of Object.values(block.values)) {
    if (value.type === 'product_select' && value.productId) ids.push(value.productId);
    if (value.type === 'product_multi_select') ids.push(...value.productIds);
    if (value.type === 'product_quantity_list') ids.push(...value.items.map((i) => i.productId));
    if (value.type === 'package_tiers') {
      for (const tier of value.tiers) ids.push(...tier.items.map((i) => i.productId));
    }
  }
  return ids;
}

/** Completeness per block: incomplete → complete → needs_review (combined mode). */
export function blockCompleteness(
  draft: CampaignDraft,
  definitions: Map<string, PromotionDefinition>,
): BlockCompleteness[] {
  return draft.blocks.map((block) => {
    const def = definitions.get(block.promotionId);
    if (!def) {
      return { blockId: block.blockId, status: 'incomplete' as const, missingFields: ['ALL'] };
    }
    const visible = visibleFieldKeys(block.promotionId, def.configurationFields, block.values);
    const fields = def.configurationFields.filter((f) => visible.has(f.key));
    const missing = validateBlockFields(
      block,
      { configurationFields: fields.map((f) => ({ key: f.key, type: f.type, required: f.required, minimum: f.minimum, maximum: f.maximum })) },
    );
    if (missing.length > 0) {
      return { blockId: block.blockId, status: 'incomplete' as const, missingFields: missing };
    }
    if (draft.combinationMode === 'combined') {
      return { blockId: block.blockId, status: 'needs_review' as const, missingFields: [] };
    }
    return { blockId: block.blockId, status: 'complete' as const, missingFields: [] };
  });
}

/** Builds the Step 09 transfer payload — product REFERENCES only, never prices. */
export function buildTransferPayload(
  draft: CampaignDraft,
  definitions: Map<string, PromotionDefinition>,
): CampaignTransferPayload | null {
  const completeness = blockCompleteness(draft, definitions);
  const campaignValid =
    draft.name.trim().length > 0 && draft.goal !== null && draft.blocks.length > 0;
  const allBlocksComplete = completeness.every((c) => c.status !== 'incomplete');
  if (!campaignValid || !allBlocksComplete || !draft.goal) return null;

  const productIds = [
    ...new Set(draft.blocks.flatMap((block) => collectProductIds(block))),
  ];

  return {
    schemaVersion: 1,
    campaign: {
      name: draft.name.trim(),
      goal: draft.goal,
      description: draft.description.trim(),
      period: draft.period,
      combinationMode: draft.combinationMode,
    },
    blocks: draft.blocks.map((block, index) => ({
      blockId: block.blockId,
      promotionId: block.promotionId,
      order: index,
      values: block.values,
    })),
    productIds,
    validation: {
      validatedAt: new Date().toISOString(),
      datasetVersion: draft.blocks[0]?.datasetVersion ?? '',
      completeBlocks: completeness.filter((c) => c.status !== 'incomplete').length,
      incompleteBlocks: completeness.filter((c) => c.status === 'incomplete').length,
    },
  };
}
