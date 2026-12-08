import { simulateCampaign as simulateShared, compareScenarios as compareShared } from '@jual-lah/shared/financial';
import type { EngineInput } from './financial-engine.js';
import { loadPromotionDataset } from '../../services/promotion-knowledge.service.js';

export function simulateCampaign(input: EngineInput, options: { transactionCount: number }) {
  return simulateShared({ ...input, dataset: loadPromotionDataset() }, options);
}
export function compareScenarios(scenarios: Array<{ scenarioId: string; label: string; input: EngineInput }>) {
  const dataset = loadPromotionDataset();
  return compareShared(scenarios.map((item) => ({ ...item, input: { ...item.input, dataset } })));
}
