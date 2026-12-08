import type {
  PromotionId, SalesGoalId, PromotionDefinition, PromotionConfigurationField,
  ConfigurationFieldType, LocalizedText,
} from '@jual-lah/shared';

/** Unique local block id — NOT the canonical promotion id (duplicates allowed). */
export type BlockId = string;

export type CombinationMode = 'independent' | 'combined' | 'alternative';

/** Field value shapes keyed by the field's declared type. */
export type FieldValue =
  | { type: 'product_select'; productId: string | null }
  | { type: 'product_multi_select'; productIds: string[] }
  | { type: 'product_quantity_list'; items: Array<{ productId: string; quantity: number }> }
  | { type: 'currency_sen'; sen: number | null }
  | { type: 'integer_quantity'; quantity: number | null }
  | { type: 'percentage'; percent: number | null }
  | { type: 'date_range'; start: string; end: string }
  | { type: 'time_range'; start: string; end: string }
  | { type: 'customer_group'; group: string | null }
  | { type: 'purchase_threshold'; sen: number | null }
  | { type: 'optional_text'; text: string }
  | { type: 'package_tiers'; tiers: Array<{ label: string; priceSen: number; items: Array<{ productId: string; quantity: number }> }> };

export interface PromotionBlock {
  /** Local unique id (stable React key even for duplicate promotion types). */
  blockId: BlockId;
  /** Canonical promotion id from the Step 07 dataset. */
  promotionId: PromotionId;
  /** Snapshot of datasetVersion used when the block was created. */
  datasetVersion: string;
  /** Values keyed by the promotion's stable configuration field keys. */
  values: Record<string, FieldValue>;
}

export interface CampaignDraft {
  schemaVersion: 1;
  name: string;
  goal: SalesGoalId | null;
  description: string;
  period: { start: string; end: string } | null;
  combinationMode: CombinationMode;
  blocks: PromotionBlock[];
}

export const EMPTY_DRAFT: CampaignDraft = {
  schemaVersion: 1,
  name: '',
  goal: null,
  description: '',
  period: null,
  combinationMode: 'independent',
  blocks: [],
};

/** Max blocks per campaign for the MVP. */
export const MAX_PROMOTION_BLOCKS = 10;

export interface BlockCompleteness {
  blockId: BlockId;
  status: 'incomplete' | 'complete' | 'needs_review';
  missingFields: string[];
}

export interface ConflictWarning {
  level: 'info' | 'warning' | 'error';
  messageKey: string;
  blockIds: BlockId[];
}

/** Versioned transfer payload passed to Step 09 (no authoritative prices). */
export interface CampaignTransferPayload {
  schemaVersion: 1;
  campaign: {
    name: string;
    goal: SalesGoalId;
    description: string;
    period: { start: string; end: string } | null;
    combinationMode: CombinationMode;
  };
  blocks: Array<{
    blockId: BlockId;
    promotionId: PromotionId;
    order: number;
    values: Record<string, FieldValue>;
  }>;
  /** Product id references only — Step 09 reloads authoritative data. */
  productIds: string[];
  validation: {
    validatedAt: string;
    datasetVersion: string;
    completeBlocks: number;
    incompleteBlocks: number;
  };
}

export type { PromotionId, SalesGoalId, PromotionDefinition, PromotionConfigurationField, ConfigurationFieldType, LocalizedText };
