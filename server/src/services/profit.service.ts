import { Product } from '../models/product.model.js';
import type { ProductSnapshot } from '../engines/financial/financial.types.js';
import { evaluateTransaction } from '../engines/financial/financial-engine.js';
import { simulateCampaign, compareScenarios } from '../engines/financial/simulation-engine.js';
import type { EngineInput } from '../engines/financial/financial-engine.js';
import type { EvaluationRequest } from '../engines/financial/financial.types.js';

export class ProfitError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'ProfitError';
  }
}

/**
 * Profit service — bridges the database (authoritative products) with the
 * pure financial engine. Product costs/prices are NEVER taken from clients.
 */
async function loadAuthoritativeProducts(
  userId: string,
  scenarioQuantities: Record<string, number>,
): Promise<Map<string, ProductSnapshot>> {
  const productIds = Object.keys(scenarioQuantities);
  // Batch retrieval — one query, owner-scoped.
  const docs = await Product.find({
    _id: { $in: productIds },
    userId,
  });

  const snapshots = new Map<string, ProductSnapshot>();
  for (const doc of docs) {
    snapshots.set(String(doc._id), {
      id: String(doc._id),
      name: doc.name,
      unitCostSen: doc.costPriceSen,
      normalPriceSen: doc.sellingPriceSen,
      unit: doc.unit,
      stockQuantity: doc.stockQuantity,
      status: doc.status,
      updatedAt: doc.updatedAt.toISOString(),
    });
  }

  // Reject missing or non-owned products
  for (const id of productIds) {
    if (!snapshots.has(id)) {
      throw new ProfitError('PRODUCT_NOT_FOUND');
    }
  }
  // Reject archived products in new configurations
  for (const [id, snapshot] of snapshots) {
    if (snapshot.status === 'archived') {
      void id;
      throw new ProfitError('PRODUCT_ARCHIVED');
    }
  }
  return snapshots;
}

export const profitService = {
  async evaluate(userId: string, request: EvaluationRequest) {
    const products = await loadAuthoritativeProducts(userId, request.scenario.purchasedQuantities);
    const engineInput: EngineInput = { request, products };
    return evaluateTransaction(engineInput);
  },

  async simulate(userId: string, request: EvaluationRequest, transactionCount: number) {
    const products = await loadAuthoritativeProducts(userId, request.scenario.purchasedQuantities);
    return simulateCampaign({ request, products }, { transactionCount });
  },

  async compare(
    userId: string,
    scenarios: Array<{ scenarioId: string; label: string; request: EvaluationRequest }>,
  ) {
    const evaluated = await Promise.all(
      scenarios.map(async (s) => {
        const products = await loadAuthoritativeProducts(userId, s.request.scenario.purchasedQuantities);
        return { scenarioId: s.scenarioId, label: s.label, input: { request: s.request, products } };
      }),
    );
    return compareScenarios(evaluated);
  },

  /** Simple simulator mode: one pseudo-block using the fixed-bundle model. */
  async simulateSimple(
    userId: string,
    input: {
      products: Array<{ productId: string; quantity: number }>;
      proposedPriceSen: number;
      additionalCosts: Record<string, number | undefined>;
      targetMarginBps: number;
      baselineTransactionCount?: number;
    },
  ) {
    const quantities: Record<string, number> = {};
    for (const item of input.products) {
      quantities[item.productId] = (quantities[item.productId] ?? 0) + item.quantity;
    }
    const request: EvaluationRequest = {
      campaignName: 'Simulator',
      combinationMode: 'independent',
      promotionBlocks: [
        {
          blockId: 'sim-1',
          promotionId: 'P01',
          values: {
            items: { type: 'product_quantity_list', items: input.products },
            bundlePriceSen: { type: 'currency_sen', sen: input.proposedPriceSen },
            extraCostSen: { type: 'currency_sen', sen: input.additionalCosts.otherSen ?? 0 },
          },
        },
      ],
      scenario: { purchasedQuantities: quantities },
      additionalCosts: input.additionalCosts,
      targetMarginBps: input.targetMarginBps,
      baselineTransactionCount: input.baselineTransactionCount,
    };
    const products = await loadAuthoritativeProducts(userId, quantities);
    return evaluateTransaction({ request, products });
  },
};
