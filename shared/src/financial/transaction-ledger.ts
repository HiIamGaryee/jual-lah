import type {
  EvaluationTraceEntry, FinancialWarning, MoneySen, ProductSnapshot, PromotionBlockInput,
} from './financial.types.js';

/**
 * Transaction ledger — prevents double counting when multiple promotion
 * blocks reference the same products in combined mode.
 *
 * Tracks: per-product paid allocations, free/reward allocations, applied
 * price overrides and applied discounts. A product's quantity can be paid
 * once and rewarded once; rewards never recursively qualify.
 */

export interface LedgerEntry {
  productId: string;
  paidQty: number;
  freeQty: number;
  priceOverrideSen: MoneySen | null;
  discountsAppliedSen: MoneySen;
}

export class TransactionLedger {
  private entries = new Map<string, LedgerEntry>();

  constructor(
    private products: Map<string, ProductSnapshot>,
    private trace: EvaluationTraceEntry[],
  ) {}

  /** Claims paid quantity for a product (fails if already claimed paid by another block). */
  claimPaid(productId: string, qty: number, blockId: string): boolean {
    const entry = this.getEntry(productId);
    if (entry.paidQty > 0) {
      return false; // already allocated to another block
    }
    entry.paidQty = qty;
    void blockId;
    return true;
  }

  /** Claims free/reward quantity (gifts can stack only if explicitly allowed). */
  claimFree(productId: string, qty: number, blockId: string): boolean {
    const entry = this.getEntry(productId);
    if (entry.freeQty > 0) {
      this.trace.push({
        stage: 9,
        stageKey: 'reward',
        blockId,
        productId,
        explanationKey: 'duplicateReward',
      });
      return false;
    }
    entry.freeQty = qty;
    return true;
  }

  setPriceOverride(productId: string, priceSen: MoneySen, blockId: string): boolean {
    const entry = this.getEntry(productId);
    if (entry.priceOverrideSen !== null && entry.priceOverrideSen !== priceSen) {
      return false; // conflicting fixed prices
    }
    entry.priceOverrideSen = priceSen;
    void blockId;
    return true;
  }

  addDiscount(productId: string, amountSen: MoneySen): void {
    this.getEntry(productId).discountsAppliedSen += amountSen;
  }

  getEntry(productId: string): LedgerEntry {
    let entry = this.entries.get(productId);
    if (!entry) {
      entry = { productId, paidQty: 0, freeQty: 0, priceOverrideSen: null, discountsAppliedSen: 0 };
      this.entries.set(productId, entry);
    }
    return entry;
  }

  all(): LedgerEntry[] {
    return [...this.entries.values()];
  }

  /** Computes paid-line revenue: overrides else normal prices, minus discounts. */
  paidRevenue(): MoneySen {
    let revenue = 0;
    for (const entry of this.all()) {
      const product = this.products.get(entry.productId);
      if (!product) continue;
      const unitPrice = entry.priceOverrideSen ?? product.normalPriceSen;
      revenue += unitPrice * entry.paidQty - entry.discountsAppliedSen;
    }
    return Math.max(0, revenue);
  }

  /** Normal value of paid merchandise at normal prices. */
  normalPaidValue(): MoneySen {
    let value = 0;
    for (const entry of this.all()) {
      const product = this.products.get(entry.productId);
      if (!product) continue;
      value += product.normalPriceSen * entry.paidQty;
    }
    return value;
  }

  /** Retail value of free items at normal prices. */
  freeRetailValue(): MoneySen {
    let value = 0;
    for (const entry of this.all()) {
      const product = this.products.get(entry.productId);
      if (!product) continue;
      value += product.normalPriceSen * entry.freeQty;
    }
    return value;
  }

  paidCost(): MoneySen {
    let cost = 0;
    for (const entry of this.all()) {
      const product = this.products.get(entry.productId);
      if (!product) continue;
      cost += product.unitCostSen * entry.paidQty;
    }
    return cost;
  }

  freeCost(): MoneySen {
    let cost = 0;
    for (const entry of this.all()) {
      const product = this.products.get(entry.productId);
      if (!product) continue;
      cost += product.unitCostSen * entry.freeQty;
    }
    return cost;
  }
}

export interface LedgerIssue extends FinancialWarning {
  blockId: string;
}

/** Detects incompatibilities across blocks (combined mode). */
export function detectCombinedIssues(
  blocks: PromotionBlockInput[],
  ledger: TransactionLedger,
): FinancialWarning[] {
  const issues: FinancialWarning[] = [];
  for (const entry of ledger.all()) {
    if (entry.discountsAppliedSen > 0 && entry.priceOverrideSen !== null) {
      issues.push({ code: 'DUPLICATE_DISCOUNT', severity: 'warning', messageKey: 'duplicateDiscountOnFixedPrice' });
    }
  }
  void blocks;
  return issues;
}
