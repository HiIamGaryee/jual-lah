import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('shared/promotions.json');
const target = resolve('client/public/data/promotions.json');
const legacy = resolve('server/src/knowledge/promotions.json');
const canonical = readFileSync(source);

if (process.argv.includes('--sync')) {
  writeFileSync(target, canonical);
  writeFileSync(legacy, canonical);
} else if (!canonical.equals(readFileSync(target))) {
  throw new Error('Frontend promotion JSON differs from the shared canonical source. Run npm run sync:promotions.');
} else if (!canonical.equals(readFileSync(legacy))) {
  throw new Error('Legacy promotion JSON differs from the shared canonical source. Run npm run sync:promotions.');
}

const dataset = JSON.parse(canonical.toString('utf8'));
if (dataset.promotions.length !== 30 || dataset.promotions.flatMap((item) => item.examples).length !== 60) {
  throw new Error('Promotion count changed; review the canonical dataset before building.');
}
console.log(`Promotion data verified: ${dataset.promotions.length} definitions, 60 illustrative examples.`);
