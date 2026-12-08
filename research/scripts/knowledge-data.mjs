import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import {
  booksDatasetSchema, sourcesDatasetSchema, psychologyDatasetSchema,
  businessReferencesDatasetSchema, mappingsDatasetSchema, aliasesDatasetSchema,
  localExamplesDatasetSchema, decisionRulesDatasetSchema, manifestSchema,
} from '@jual-lah/shared/knowledge';
import { promptTemplateSchema } from '@jual-lah/shared/ai';

const mode = process.argv[2] ?? 'validate';
const paths = {
  books: 'books.json', sources: 'sources.json', psychology: 'psychology.json',
  references: 'business-references.json', mappings: 'promotion-psychology-mappings.json',
  aliases: 'psychology-aliases.json', examples: 'local-examples.json', rules: 'decision-rules.json',
};
const schemas = {
  books: booksDatasetSchema, sources: sourcesDatasetSchema, psychology: psychologyDatasetSchema,
  references: businessReferencesDatasetSchema, mappings: mappingsDatasetSchema,
  aliases: aliasesDatasetSchema, examples: localExamplesDatasetSchema, rules: decisionRulesDatasetSchema,
};
const read = (path) => JSON.parse(readFileSync(resolve(path), 'utf8'));
promptTemplateSchema.parse(read('shared/data/prompt-templates.json'));
const datasets = Object.fromEntries(Object.entries(paths).map(([key, file]) => [key, schemas[key].parse(read(`shared/data/${file}`))]));
const promotions = read('shared/promotions.json');
const promotionIds = new Set(promotions.promotions.map((item) => item.id));
const ids = (items, key) => new Set(items.map((item) => item[key]));
const bookIds = ids(datasets.books.records, 'id');
const sourceIds = ids(datasets.sources.records, 'id');
const psychologyIds = ids(datasets.psychology.records, 'id');
const errors = [];
const assert = (valid, message) => { if (!valid) errors.push(message); };
const unique = (items, key, label) => assert(ids(items, key).size === items.length, `Duplicate ${label}`);
const checkRefs = (items, field, known, label) => items.forEach((item) => item[field]?.forEach((ref) => assert(known.has(ref), `${label}: unknown ${field} ${ref}`)));
const normalizeSpace = (value) => value.trim().replace(/\s+/g, ' ');
const normalizeUrl = (value) => { const url = new URL(value); url.hash = ''; url.hostname = url.hostname.toLowerCase(); return url.toString(); };

unique(datasets.books.records, 'id', 'book id');
unique(datasets.sources.records, 'id', 'source id');
unique(datasets.psychology.records, 'id', 'psychology id');
unique(datasets.references.records, 'id', 'business reference id');
unique(datasets.aliases.records, 'legacyId', 'legacy psychology id');
unique(datasets.examples.records, 'id', 'local example id');
unique(datasets.rules.records, 'ruleId', 'candidate rule id');
assert(new Set(datasets.sources.records.map((item) => normalizeUrl(item.originalUrl))).size === datasets.sources.records.length, 'Duplicate source URL');
assert(new Set(datasets.mappings.records.map((item) => `${item.promotionId}:${item.psychologyId}`)).size === datasets.mappings.records.length, 'Duplicate promotion psychology mapping');
for (const [key, dataset] of Object.entries(datasets)) {
  assert(dataset.datasetVersion === datasets.books.datasetVersion, `${key}: datasetVersion mismatch`);
}
for (const item of datasets.books.records) {
  checkRefs([item], 'sourceReferences', sourceIds, item.id);
  assert(item.title === normalizeSpace(item.title), `${item.id}: title whitespace needs cleaning`);
}
for (const item of datasets.sources.records) {
  checkRefs([item], 'relatedBookIds', bookIds, item.id);
  checkRefs([item], 'relatedPsychologyIds', psychologyIds, item.id);
}
for (const item of datasets.psychology.records) {
  checkRefs([item], 'bookIds', bookIds, item.id);
  checkRefs([item], 'sourceReferences', sourceIds, item.id);
  checkRefs([item], 'applicablePromotionIds', promotionIds, item.id);
  if (item.evidenceStatus === 'source_supported') assert(item.sourceReferences.every((id) => datasets.sources.records.find((source) => source.id === id)?.reviewStatus === 'reviewed'), `${item.id}: unreviewed supporting source`);
}
for (const item of datasets.references.records) {
  checkRefs([item], 'relatedPsychologyIds', psychologyIds, item.id);
  checkRefs([item], 'sourceReferences', sourceIds, item.id);
  assert(promotionIds.has(item.promotionId), `${item.id}: unknown promotion`);
  assert(item.sourceReferences.every((id) => datasets.sources.records.find((source) => source.id === id)?.reviewStatus === 'reviewed'), `${item.id}: unreviewed source`);
  assert(item.sourceReferences.some((id) => datasets.sources.records.find((source) => source.id === id)?.sourceType === 'official_business_campaign'), `${item.id}: no official campaign source`);
}
for (const item of datasets.mappings.records) {
  assert(promotionIds.has(item.promotionId) && psychologyIds.has(item.psychologyId), `Invalid mapping ${item.promotionId}:${item.psychologyId}`);
  checkRefs([item], 'sourceReferences', sourceIds, `${item.promotionId}:${item.psychologyId}`);
  if (item.mappingStatus === 'source_supported') assert(item.sourceReferences.every((id) => datasets.sources.records.find((source) => source.id === id)?.reviewStatus === 'reviewed'), `${item.promotionId}:${item.psychologyId}: unreviewed source`);
}
for (const item of datasets.aliases.records) assert(psychologyIds.has(item.psychologyId), `${item.legacyId}: unknown psychology id`);
for (const item of datasets.examples.records) {
  assert(promotionIds.has(item.promotionId), `${item.id}: unknown promotion`);
  checkRefs([item], 'relatedPsychologyIds', psychologyIds, item.id);
}
for (const item of datasets.rules.records) {
  checkRefs([item], 'relatedPsychologyIds', psychologyIds, item.ruleId);
  checkRefs([item], 'relatedSourceIds', sourceIds, item.ruleId);
  checkRefs([item], 'candidatePromotionIds', promotionIds, item.ruleId);
}
const oldCandidates = new Set(promotions.promotions.flatMap((item) => item.psychologyCandidates.map((candidate) => candidate.candidateId)));
assert(datasets.aliases.records.length === oldCandidates.size && datasets.aliases.records.every((item) => oldCandidates.has(item.legacyId)), 'Legacy psychology aliases do not cover the canonical promotion dataset');
assert(promotions.promotions.length === 30 && promotions.promotions.flatMap((item) => item.examples).length === 60, 'Canonical promotion counts changed');
if (errors.length) { errors.forEach((error) => console.error(error)); process.exit(1); }

const checksum = (path) => createHash('sha256').update(readFileSync(resolve(path))).digest('hex');
const checksums = Object.fromEntries([...Object.values(paths).map((file) => [`data/${file}`, checksum(`shared/data/${file}`)]), ['data/prompt-templates.json', checksum('shared/data/prompt-templates.json')], ['promotions.json', checksum('shared/promotions.json')]]);
const counts = {
  bookProfileCount: datasets.books.records.length,
  reviewedBookCount: datasets.books.records.filter((item) => item.reviewStatus === 'reviewed').length,
  sourceCount: datasets.sources.records.length,
  verifiedSourceCount: datasets.sources.records.filter((item) => item.reviewStatus === 'reviewed' && item.accessStatus === 'accessible').length,
  psychologyEntryCount: datasets.psychology.records.length,
  reviewedPsychologyCount: datasets.psychology.records.filter((item) => item.reviewedAt !== null).length,
  promotionCount: promotions.promotions.length,
  illustrativePromotionExampleCount: promotions.promotions.flatMap((item) => item.examples).length,
  verifiedBusinessReferenceCount: datasets.references.records.length,
  illustrativeLocalExampleCount: datasets.examples.records.length,
  candidateRuleCount: datasets.rules.records.length,
  reviewedRuleCount: datasets.rules.records.filter((item) => item.reviewStatus === 'reviewed').length,
  pendingResearchCount: datasets.books.records.filter((item) => item.reviewStatus !== 'reviewed').length + datasets.psychology.records.filter((item) => item.evidenceStatus === 'pending_review').length + datasets.mappings.records.filter((item) => item.mappingStatus === 'pending_review').length + datasets.rules.records.filter((item) => item.reviewStatus === 'pending_review').length,
};
const limitations = ['No public research source could be retrieved in this environment because DNS resolution failed.', 'Book profiles contain user-supplied title and author only; no book content was reviewed.', 'Psychology links, local examples, and candidate rules are provisional or illustrative.', 'No business promotion case is verified; no campaign outcome is claimed.'];
const manifestPath = resolve('shared/data/knowledge-manifest.json');
const previousGeneratedAt = existsSync(manifestPath) ? read(manifestPath).generatedAt : undefined;
const manifest = manifestSchema.parse({ schemaVersion: 1, datasetVersion: datasets.books.datasetVersion, generatedAt: mode === 'sync' || !previousGeneratedAt ? new Date().toISOString() : previousGeneratedAt, ...counts, checksums, knownLimitations: limitations });
const report = { schemaVersion: 1, generatedAt: manifest.generatedAt, counts, accessibleSources: datasets.sources.records.filter((item) => item.accessStatus === 'accessible').map((item) => item.id), inaccessibleSources: datasets.sources.records.filter((item) => item.accessStatus === 'inaccessible').map((item) => item.id), booksWithReviewedMaterial: datasets.books.records.filter((item) => item.reviewStatus !== 'metadata_only').map((item) => item.id), metadataOnlyBooks: datasets.books.records.filter((item) => item.reviewStatus === 'metadata_only').map((item) => item.id), limitations };
if (mode === 'clean') {
  console.log('Data cleaning audit passed: no duplicate identifiers, URLs, mappings, broken references, or extra whitespace in book titles.');
} else if (mode === 'sync') {
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  mkdirSync(resolve('client/public/data'), { recursive: true });
  for (const file of [...Object.values(paths), 'prompt-templates.json', 'knowledge-manifest.json']) writeFileSync(resolve(`client/public/data/${file}`), readFileSync(resolve(`shared/data/${file}`)));
  mkdirSync(resolve('research/reports'), { recursive: true });
  writeFileSync(resolve('research/reports/research-coverage.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Knowledge assets and manifest synchronized.');
} else if (mode === 'check' || mode === 'validate' || mode === 'report') {
  assert(existsSync(manifestPath), 'Knowledge manifest missing; run knowledge:sync');
  if (existsSync(manifestPath)) {
    const current = manifestSchema.parse(read(manifestPath));
    assert(JSON.stringify(current) === JSON.stringify(manifest), 'Knowledge manifest differs from validated datasets');
  }
  if (mode === 'check') for (const file of [...Object.values(paths), 'prompt-templates.json', 'knowledge-manifest.json']) {
    assert(existsSync(resolve(`client/public/data/${file}`)), `Frontend asset missing: ${file}`);
    if (existsSync(resolve(`client/public/data/${file}`))) assert(readFileSync(resolve(`client/public/data/${file}`)).equals(readFileSync(resolve(`shared/data/${file}`))), `Frontend asset drift: ${file}`);
  }
  if (mode === 'report') console.log(JSON.stringify(report, null, 2));
  if (errors.length) { errors.forEach((error) => console.error(error)); process.exit(1); }
  console.log(`Knowledge ${mode} passed: ${counts.bookProfileCount} book profiles, ${counts.psychologyEntryCount} pending concepts, ${counts.verifiedBusinessReferenceCount} verified business references, ${counts.candidateRuleCount} candidate rules.`);
} else throw new Error(`Unknown mode: ${mode}`);
