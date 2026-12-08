import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promotionDatasetSchema, type ValidatedPromotionDataset } from '../schemas/promotion-knowledge.schema.js';

/**
 * Static promotion knowledge service.
 *
 * The canonical dataset is version-controlled JSON, validated once at load
 * with Zod — malformed knowledge data throws immediately rather than being
 * silently served. No write operations exist: merchants can never modify
 * global promotion definitions.
 */

let cached: ValidatedPromotionDataset | null = null;

export function loadPromotionDataset(): ValidatedPromotionDataset {
  if (cached) return cached;
  const datasetPath = join(import.meta.dirname ?? '.', '../knowledge/promotions.json');
  const raw = JSON.parse(readFileSync(datasetPath, 'utf8'));
  const parsed = promotionDatasetSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Promotion dataset validation failed: ${issues.join('; ')}`);
  }
  cached = parsed.data;
  return cached;
}

export function listPromotions() {
  return loadPromotionDataset().promotions.filter((p) => p.enabled);
}

export function getPromotionById(id: string) {
  return listPromotions().find((p) => p.id === id) ?? null;
}

export function getPromotionBySlug(slug: string) {
  return listPromotions().find((p) => p.slug === slug) ?? null;
}

export function getDatasetMeta() {
  const dataset = loadPromotionDataset();
  return {
    schemaVersion: dataset.schemaVersion,
    datasetVersion: dataset.datasetVersion,
    promotionCount: dataset.promotions.length,
  };
}
