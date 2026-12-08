import { z } from 'zod';

const dimensions = ['financial','objective','product','psychology','business','operational','reference'] as const;
export type Dimension = typeof dimensions[number];
export const weightsSchema = z.object(Object.fromEntries(dimensions.map((id) => [id, z.number().int().min(0).max(100)])) as Record<Dimension, z.ZodNumber>).strict().refine((value) => dimensions.reduce((sum, id) => sum + value[id], 0) === 100, 'Weights must sum to 100');
export const DEFAULT_WEIGHTS = weightsSchema.parse({ financial: 30, objective: 25, product: 15, psychology: 10, business: 10, operational: 5, reference: 5 });
export type ScoreInput = Partial<Record<Dimension, number | null>>;
export interface ScoreResult { score: number; coverage: number; dimensions: Record<Dimension, { value: number | null; weight: number; contribution: number }> }
export function scoreCandidate(input: ScoreInput, weights = DEFAULT_WEIGHTS): ScoreResult {
  const validated = weightsSchema.parse(weights);
  let total = 0; let covered = 0;
  const output = {} as ScoreResult['dimensions'];
  for (const id of dimensions) {
    const value = input[id] ?? null;
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) throw new Error('INVALID_SCORE');
    const contribution = value === null ? 0 : value * validated[id] / 100;
    output[id] = { value, weight: validated[id], contribution };
    total += contribution;
    if (value !== null) covered += validated[id];
  }
  return { score: Math.round(total * 100) / 100, coverage: covered, dimensions: output };
}
