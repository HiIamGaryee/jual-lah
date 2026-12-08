import type {
  EvaluationTraceEntry, FinancialWarning, MoneySen, ProductSnapshot, PromotionBlockInput,
  TransactionScenario,
} from '../financial.types.js';
import { TransactionLedger } from '../transaction-ledger.js';

/**
 * Evaluator contract. Each evaluator receives validated block values,
 * authoritative products and the transaction scenario, and applies its
 * effects to the shared ledger (combined mode) or computes standalone
 * numbers. Pure — no database access.
 */
export interface EvaluatorContext {
  block: PromotionBlockInput;
  products: Map<string, ProductSnapshot>;
  scenario: TransactionScenario;
  ledger: TransactionLedger;
  trace: EvaluationTraceEntry[];
  warnings: FinancialWarning[];
}

export interface EvaluatorResult {
  status: 'applied' | 'not_eligible' | 'requires_input' | 'unsupported' | 'conflict' | 'conditional';
  reason?: string;
}

export type Evaluator = (ctx: EvaluatorContext) => EvaluatorResult;

/** Typed field value readers (dataset JSON never executes). */
export function readProductQuantityList(
  values: Record<string, unknown>,
  key: string,
): Array<{ productId: string; quantity: number }> {
  const raw = values[key] as { type?: string; items?: Array<{ productId: string; quantity: number }> } | undefined;
  if (raw?.type === 'product_quantity_list' && Array.isArray(raw.items)) {
    return raw.items;
  }
  return [];
}

export function readCurrencySen(values: Record<string, unknown>, key: string): MoneySen | null {
  const raw = values[key] as { type?: string; sen?: number | null } | undefined;
  if (raw?.type === 'currency_sen' || raw?.type === 'purchase_threshold') {
    return typeof raw.sen === 'number' ? raw.sen : null;
  }
  return null;
}

export function readIntegerQuantity(values: Record<string, unknown>, key: string): number | null {
  const raw = values[key] as { type?: string; quantity?: number | null } | undefined;
  if (raw?.type === 'integer_quantity') {
    return typeof raw.quantity === 'number' ? raw.quantity : null;
  }
  return null;
}

export function readPercentage(values: Record<string, unknown>, key: string): number | null {
  const raw = values[key] as { type?: string; percent?: number | null } | undefined;
  if (raw?.type === 'percentage') {
    return typeof raw.percent === 'number' ? raw.percent : null;
  }
  return null;
}

export function readProductId(values: Record<string, unknown>, key: string): string | null {
  const raw = values[key] as { type?: string; productId?: string | null } | undefined;
  if (raw?.type === 'product_select') {
    return raw.productId ?? null;
  }
  return null;
}

export function readProductIds(values: Record<string, unknown>, key: string): string[] {
  const raw = values[key] as { type?: string; productIds?: string[] } | undefined;
  if (raw?.type === 'product_multi_select' && Array.isArray(raw.productIds)) {
    return raw.productIds;
  }
  return [];
}

export function readCustomerGroup(values: Record<string, unknown>, key: string): string | null {
  const raw = values[key] as { type?: string; group?: string | null } | undefined;
  if (raw?.type === 'customer_group') {
    return raw.group ?? null;
  }
  return null;
}
