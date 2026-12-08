import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promotionDatasetSchema } from '../schemas/promotion-knowledge.schema.js';

/**
 * Development/test-time dataset validation command.
 * Usage: npm run validate:knowledge — fails loudly on malformed knowledge data.
 */
const datasetPath = join(import.meta.dirname ?? '.', '../knowledge/promotions.json');

try {
  const raw = readFileSync(datasetPath, 'utf8');
  const parsed = promotionDatasetSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    console.error('❌ Promotion dataset validation FAILED:');
    for (const issue of parsed.error.issues.slice(0, 20)) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }
  const { promotions, datasetVersion } = parsed.data;
  const examples = promotions.reduce((sum, p) => sum + p.examples.length, 0);
  console.log(
    `✅ Promotion dataset valid — version ${datasetVersion}, ${promotions.length} promotions, ${examples} examples`,
  );
} catch (error) {
  console.error('❌ Could not load dataset:', error instanceof Error ? error.message : error);
  process.exit(1);
}
