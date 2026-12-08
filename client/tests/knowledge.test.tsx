import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  booksDatasetSchema, sourcesDatasetSchema, psychologyDatasetSchema,
  businessReferencesDatasetSchema, mappingsDatasetSchema, aliasesDatasetSchema,
  localExamplesDatasetSchema, decisionRulesDatasetSchema, manifestSchema,
  sourceSchema, psychologySchema, candidateRuleSchema, businessReferenceSchema, conditionGroupSchema,
} from '@jual-lah/shared/knowledge';
import { knowledgeService } from '@/features/knowledge/services/knowledge.service';
import ReferencesPage from '@/features/knowledge/components/ReferencesPage';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';

vi.mock('@/features/knowledge/services/knowledge.service', async (original) => {
  const actual = await original<typeof import('@/features/knowledge/services/knowledge.service')>();
  return { ...actual, knowledgeService: { ...actual.knowledgeService, getBusinessReferences: vi.fn(), getLocalExamples: vi.fn(), getSources: vi.fn() } };
});
vi.mock('@/features/promotions/services/promotion-knowledge.service', () => ({ fetchPromotionLibrary: vi.fn() }));

const data = (name: string) => JSON.parse(readFileSync(resolve(__dirname, `../../shared/data/${name}.json`), 'utf8')) as unknown;
const promotions = JSON.parse(readFileSync(resolve(__dirname, '../../shared/promotions.json'), 'utf8')) as { promotions: Array<{ id: string; examples: unknown[] }> };

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

describe('knowledge data validation', () => {
  it('preserves canonical promotion and research inventory', () => {
    expect(promotions.promotions).toHaveLength(30);
    expect(promotions.promotions.flatMap((item) => item.examples)).toHaveLength(60);
    expect(booksDatasetSchema.parse(data('books')).records).toHaveLength(10);
    expect(sourcesDatasetSchema.parse(data('sources')).records).toHaveLength(0);
    expect(psychologyDatasetSchema.parse(data('psychology')).records).toHaveLength(40);
    expect(businessReferencesDatasetSchema.parse(data('business-references')).records).toHaveLength(0);
    expect(mappingsDatasetSchema.parse(data('promotion-psychology-mappings')).records).toHaveLength(31);
    expect(aliasesDatasetSchema.parse(data('psychology-aliases')).records).toHaveLength(25);
    expect(localExamplesDatasetSchema.parse(data('local-examples')).records).toHaveLength(12);
    expect(decisionRulesDatasetSchema.parse(data('decision-rules')).records).toHaveLength(8);
  });
  it('rejects unsupported claims and untyped conditions', () => {
    const principle = psychologyDatasetSchema.parse(data('psychology')).records[0];
    expect(psychologySchema.safeParse({ ...principle, evidenceStatus: 'source_supported' }).success).toBe(false);
    const rule = decisionRulesDatasetSchema.parse(data('decision-rules')).records[0];
    expect(candidateRuleSchema.safeParse({ ...rule, conditionGroup: { all: [{ field: 'unknown', operator: 'execute', value: true }] } }).success).toBe(false);
    expect(conditionGroupSchema.safeParse({ all: [{ any: [{ field: 'businessType', operator: 'equals', value: 'food' }, { field: 'knownStock', operator: 'is_unknown' }] }] }).success).toBe(true);
    expect(sourceSchema.safeParse({ id: 'SRC-001', originalUrl: 'not-a-url' }).success).toBe(false);
    expect(businessReferenceSchema.safeParse({ id: 'REF-001', verificationStatus: 'verified', sourceReferences: [] }).success).toBe(false);
  });
  it('manifest counts and public assets match canonical datasets', () => {
    const manifest = manifestSchema.parse(data('knowledge-manifest'));
    expect(manifest.bookProfileCount).toBe(booksDatasetSchema.parse(data('books')).records.length);
    expect(manifest.psychologyEntryCount).toBe(psychologyDatasetSchema.parse(data('psychology')).records.length);
    expect(manifest.verifiedBusinessReferenceCount).toBe(0);
    for (const name of ['books','sources','psychology','business-references','promotion-psychology-mappings','psychology-aliases','local-examples','decision-rules','knowledge-manifest']) {
      expect(readFileSync(resolve(__dirname, `../../shared/data/${name}.json`))).toEqual(readFileSync(resolve(__dirname, `../public/data/${name}.json`)));
    }
  });
});

describe('static knowledge service', () => {
  it('loads and validates book profiles from a static asset', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => data('books') });
    vi.stubGlobal('fetch', fetcher);
    expect(await knowledgeService.getBooks()).toHaveLength(10);
    expect(fetcher).toHaveBeenCalledWith(expect.stringMatching(/\/data\/books\.json$/));
    vi.unstubAllGlobals();
  });
  it('rejects invalid static JSON instead of returning records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ records: [] }) }));
    await expect(knowledgeService.getCandidateRules()).rejects.toThrow('DATA_INVALID_SCHEMA');
    vi.unstubAllGlobals();
  });
});

describe('reference page', () => {
  const examples = localExamplesDatasetSchema.parse(data('local-examples')).records;
  const renderPage = () => render(<MemoryRouter><ReferencesPage /></MemoryRouter>);
  it('shows no fabricated verified cases and filters illustrative examples', async () => {
    vi.mocked(knowledgeService.getBusinessReferences).mockResolvedValue([]);
    vi.mocked(knowledgeService.getLocalExamples).mockResolvedValue(examples);
    vi.mocked(knowledgeService.getSources).mockResolvedValue([]);
    vi.mocked(fetchPromotionLibrary).mockResolvedValue({ promotions: [], meta: { schemaVersion: 1, datasetVersion: 'test', promotionCount: 0, categoryIds: [], salesGoalIds: [] } });
    renderPage();
    expect(await screen.findByText(/Belum ada rujukan bisnes yang disahkan/i)).toBeInTheDocument();
    expect(screen.getAllByText('Ilustrasi')).toHaveLength(12);
    fireEvent.click(screen.getByRole('combobox', { name: 'Kategori bisnes' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Makanan' }));
    expect(screen.getAllByText('Ilustrasi')).toHaveLength(examples.filter((item) => item.businessType === 'food').length);
    fireEvent.change(screen.getByLabelText('Cari contoh promo'), { target: { value: 'zzzz' } });
    await waitFor(() => expect(screen.getByText('Tiada contoh yang sepadan.')).toBeInTheDocument());
  });
  it('reports static dataset loading errors', async () => {
    vi.mocked(knowledgeService.getBusinessReferences).mockRejectedValue(new Error('missing'));
    vi.mocked(knowledgeService.getLocalExamples).mockResolvedValue([]);
    vi.mocked(knowledgeService.getSources).mockResolvedValue([]);
    vi.mocked(fetchPromotionLibrary).mockResolvedValue({ promotions: [], meta: { schemaVersion: 1, datasetVersion: 'test', promotionCount: 0, categoryIds: [], salesGoalIds: [] } });
    renderPage();
    expect(await screen.findByText('Data rujukan tidak dapat dimuatkan.')).toBeInTheDocument();
  });
});
