import { useCallback, useMemo, useState } from 'react';
import type { PromotionDefinition, PromotionId } from '@jual-lah/shared';
import {
  EMPTY_DRAFT, MAX_PROMOTION_BLOCKS,
  type BlockId, type CampaignDraft, type CombinationMode, type FieldValue, type PromotionBlock,
} from '../types/builder.types';
import { clearHiddenValues } from '../utils/field-dependencies';
import { usePromotionLibrary } from '@/features/promotions/hooks/usePromotionLibrary';
import type { BlockCompleteness, ConflictWarning, CampaignTransferPayload } from '../types/builder.types';
import { blockCompleteness, detectConflicts, buildTransferPayload } from '../utils/builder-completeness';
import { builderDraftStore, usePromotionBuilderDraft } from './useBuilderDraftStore';

function nextBlockId(): BlockId {
  return `blk-${crypto.randomUUID()}`;
}

function defaultValuesFor(
  definition: PromotionDefinition,
): Record<string, FieldValue> {
  const values: Record<string, FieldValue> = {};
  for (const field of definition.configurationFields) {
    switch (field.type) {
      case 'product_select':
        values[field.key] = { type: 'product_select', productId: null };
        break;
      case 'product_multi_select':
        values[field.key] = { type: 'product_multi_select', productIds: [] };
        break;
      case 'product_quantity_list':
        values[field.key] = { type: 'product_quantity_list', items: [] };
        break;
      case 'currency_sen':
      case 'purchase_threshold':
        values[field.key] = { type: field.type, sen: null };
        break;
      case 'integer_quantity':
        values[field.key] = { type: 'integer_quantity', quantity: null };
        break;
      case 'percentage':
        values[field.key] = { type: 'percentage', percent: null };
        break;
      case 'date_range':
      case 'time_range':
        values[field.key] = { type: field.type, start: '', end: '' };
        break;
      case 'customer_group':
        values[field.key] = { type: 'customer_group', group: null };
        break;
      case 'optional_text':
        values[field.key] = { type: 'optional_text', text: '' };
        break;
      case 'package_tiers':
        values[field.key] = { type: 'package_tiers', tiers: [] };
        break;
    }
  }
  return values;
}

/**
 * Campaign draft state — kept in React state (NOT persisted; saved campaigns
 * are Step 13). Blocks have unique local ids so duplicate promotion types
 * never share state.
 */
export function usePromotionBuilder() {
  const { setDraft, ...draft } = usePromotionBuilderDraft();
  const [initializedFromUrl, setInitializedFromUrl] = useState(false);
  const { data, status } = usePromotionLibrary();

  const definitions = useMemo(() => {
    const map = new Map<string, PromotionDefinition>();
    for (const p of data?.promotions ?? []) map.set(p.id, p);
    return map;
  }, [data]);

  /** Adds a block for a canonical promotion id (validates against the dataset). */
  const addBlock = useCallback(
    (promotionId: PromotionId): BlockId | null => {
      const definition = definitions.get(promotionId);
      if (!definition || !definition.enabled) return null;
      if (builderDraftStore.get().blocks.length >= MAX_PROMOTION_BLOCKS) return null;
      const blockId = nextBlockId();
      setDraft((d) => ({
        ...d,
        blocks: [
          ...d.blocks,
          {
            blockId,
            promotionId,
            datasetVersion: data?.meta.datasetVersion ?? '',
            values: defaultValuesFor(definition),
          },
        ],
      }));
      return blockId;
    },
    [definitions, data?.meta.datasetVersion, setDraft],
  );

  const removeBlock = useCallback((blockId: BlockId) => {
    setDraft((d) => ({ ...d, blocks: d.blocks.filter((b) => b.blockId !== blockId) }));
  }, [setDraft]);

  const duplicateBlock = useCallback(
    (blockId: BlockId): BlockId | null => {
      const source = draft.blocks.find((b) => b.blockId === blockId);
      if (!source || draft.blocks.length >= MAX_PROMOTION_BLOCKS) return null;
      const newId = nextBlockId();
      setDraft((d) => {
        const index = d.blocks.findIndex((b) => b.blockId === blockId);
        const copy: PromotionBlock = { ...source, blockId: newId, values: { ...source.values } };
        const blocks = [...d.blocks];
        blocks.splice(index + 1, 0, copy);
        return { ...d, blocks };
      });
      return newId;
    },
    [draft.blocks, setDraft],
  );

  const moveBlock = useCallback((blockId: BlockId, direction: -1 | 1) => {
    setDraft((d) => {
      const index = d.blocks.findIndex((b) => b.blockId === blockId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= d.blocks.length) return d;
      const blocks = [...d.blocks];
      const [moved] = blocks.splice(index, 1);
      if (moved) blocks.splice(target, 0, moved);
      return { ...d, blocks };
    });
  }, [setDraft]);

  /** Updates one field value within a block (clears hidden dependents). */
  const setFieldValue = useCallback((blockId: BlockId, fieldKey: string, value: FieldValue) => {
    setDraft((d) => ({
      ...d,
      blocks: d.blocks.map((block) => {
        if (block.blockId !== blockId) return block;
        const nextValues = { ...block.values, [fieldKey]: value };
        const definition = definitions.get(block.promotionId);
        const cleaned = definition
          ? clearHiddenValues(block.promotionId, definition.configurationFields, nextValues)
          : nextValues;
        return { ...block, values: cleaned };
      }),
    }));
  }, [definitions, setDraft]);

  const setCampaignInfo = useCallback(
    (info: Partial<Pick<CampaignDraft, 'name' | 'goal' | 'description' | 'period'>>) => {
      setDraft((d) => ({ ...d, ...info }));
    },
    [setDraft],
  );

  const setCombinationMode = useCallback((mode: CombinationMode) => {
    setDraft((d) => ({ ...d, combinationMode: mode }));
  }, [setDraft]);

  const completeness: BlockCompleteness[] = useMemo(
    () => blockCompleteness(draft, definitions),
    [draft, definitions],
  );

  const conflicts: ConflictWarning[] = useMemo(
    () => detectConflicts(draft, definitions),
    [draft, definitions],
  );

  const transferPayload: CampaignTransferPayload | null = useMemo(
    () => buildTransferPayload(draft, definitions),
    [draft, definitions],
  );

  return {
    draft, definitions, datasetStatus: status,
    initializedFromUrl, setInitializedFromUrl,
    addBlock, removeBlock, duplicateBlock, moveBlock, setFieldValue,
    setCampaignInfo, setCombinationMode,
    completeness, conflicts, transferPayload,
    resetDraft: () => setDraft(EMPTY_DRAFT),
  };
}
