import { evaluateTransaction as evaluateShared, computeVolumeCompensation } from '@jual-lah/shared/financial';
import type { EngineInput as SharedInput } from '@jual-lah/shared/financial';
import { loadPromotionDataset } from '../../services/promotion-knowledge.service.js';

export type EngineInput = Omit<SharedInput, 'dataset'>;
export function evaluateTransaction(input: EngineInput) {
  return evaluateShared({ ...input, dataset: loadPromotionDataset() });
}
export { computeVolumeCompensation, loadPromotionDataset };
