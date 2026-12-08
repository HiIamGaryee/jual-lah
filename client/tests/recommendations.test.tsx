import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RecommendationsPage from '@/features/recommendations/components/RecommendationsPage';
import { recommendationService } from '@/features/recommendations/services/recommendation.service';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import { useUiStore } from '@/stores/ui.store';
import { useWorkspaceStore } from '@/stores/workspace.store';
import i18n from '@/config/i18n';
import type { RecommendationContext } from '@jual-lah/shared/intelligence';

const read = (name: string) => JSON.parse(readFileSync(resolve(__dirname, `../../shared/data/${name}.json`), 'utf8')) as { records: unknown[] };
const promotionDataset = JSON.parse(readFileSync(resolve(__dirname, '../../shared/promotions.json'), 'utf8'));
vi.mock('@/features/promotions/services/promotion-knowledge.service', () => ({ fetchPromotionLibrary: vi.fn(async () => ({ promotions: promotionDataset.promotions, meta: { schemaVersion: 1, datasetVersion: promotionDataset.datasetVersion, promotionCount: 30, categoryIds: [], salesGoalIds: [] } })) }));
vi.mock('@/features/knowledge/services/knowledge.service', () => ({ knowledgeService: {
  getPsychologyPrinciples: vi.fn(async () => read('psychology').records),
  getPromotionPsychologyMappings: vi.fn(async () => read('promotion-psychology-mappings').records),
  getBusinessReferences: vi.fn(async () => []),
  getCandidateRules: vi.fn(async () => read('decision-rules').records),
  getPromptTemplate: vi.fn(async () => JSON.parse(readFileSync(resolve(__dirname, '../../shared/data/prompt-templates.json'), 'utf8'))),
} }));

const seed = () => [
  localProductsRepository.createProduct({ name: 'Nasi Lemak', category: 'food', costPriceSen: 250, sellingPriceSen: 500, unit: 'unit', stockQuantity: 20, description: null }),
  localProductsRepository.createProduct({ name: 'Teh Ais', category: 'beverage', costPriceSen: 80, sellingPriceSen: 250, unit: 'cup', stockQuantity: 20, description: null }),
  localProductsRepository.createProduct({ name: 'Karipap', category: 'food', costPriceSen: 50, sellingPriceSen: 150, unit: 'piece', stockQuantity: 20, description: null }),
];
const context = (ids: string[]): RecommendationContext => ({
  workspaceId: useWorkspaceStore.getState().workspace.workspaceId, businessType: 'food', primarySalesGoal: 'increase_average_order_value',
  selectedProductIds: ids, targetMarginBps: 3000, minimumContributionSen: null, maximumDiscountBps: null, maximumPromotionBudgetSen: null, promotionQuantityLimit: null,
  allowFreeProducts: true, allowBelowCostOffers: false, allowDeferredRewards: false, allowPromotionStacking: true,
  complementaryProductGroups: [[ids[0]!, ids[1]!]], customerTrackingAvailable: null, genuineTimeLimitConfirmed: null,
  genuineReferencePriceConfirmed: null, additionalVariableCostsSen: 0, preferredLanguage: 'ms',
});

beforeEach(() => {
  localStorage.clear(); builderDraftStore.clear();
  useUiStore.setState({ locale: 'ms' });
  void i18n.changeLanguage('ms');
  useWorkspaceStore.setState((state) => ({ workspace: { ...state.workspace, businessType: 'food', primarySalesGoal: 'increase_average_order_value', onboardingStatus: 'completed' } }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('local recommendation workflow', () => {
  it('uses actual local products and transfers a current evaluated candidate into the builder', async () => {
    const products = seed();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const output = await recommendationService.generate(context(products.map((item) => item.id)));
    const candidate = output.candidates.find((item) => item.promotionIds[0] === 'P01');
    expect(candidate?.financialResult?.status).toBe('calculated');
    expect(candidate?.financialResult?.contributionSen).toBeGreaterThan(0);
    await recommendationService.transferToBuilder(candidate!, 'replace', output.merchantContext);
    expect(builderDraftStore.get().blocks[0]?.promotionId).toBe('P01');
    expect(builderDraftStore.get().blocks[0]?.values.items).toMatchObject({ type: 'product_quantity_list', items: [{ productId: products[0]!.id, quantity: 1 }, { productId: products[1]!.id, quantity: 1 }] });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('rejects transfer after a product price changes', async () => {
    const products = seed();
    const output = await recommendationService.generate(context(products.map((item) => item.id)));
    const candidate = output.candidates.find((item) => item.promotionIds[0] === 'P01')!;
    localProductsRepository.updateProduct(products[0]!.id, { sellingPriceSen: 600 });
    await expect(recommendationService.transferToBuilder(candidate, 'replace', output.merchantContext)).rejects.toThrow('RECOMMENDATION_OUTDATED');
  });
  it('transfers a compatible bundle and gift as two builder blocks', async () => {
    const products = seed();
    const output = await recommendationService.generate(context(products.map((item) => item.id)));
    const candidate = output.candidates.find((item) => item.promotionIds.join('+') === 'P01+P07');
    expect(candidate?.financialResult?.status).toBe('calculated');
    await recommendationService.transferToBuilder(candidate!, 'replace', output.merchantContext);
    expect(builderDraftStore.get().combinationMode).toBe('combined');
    expect(builderDraftStore.get().blocks.map((block) => block.promotionId)).toEqual(['P01','P07']);
  });
  it('renders inputs, goal query, real results and expandable score explanations', async () => {
    seed();
    render(<MemoryRouter initialEntries={['/app/recommendations?goal=clear_inventory']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Cari Idea Promo.' })).toBeInTheDocument();
    expect((screen.getByLabelText('Matlamat jualan') as HTMLSelectElement).value).toBe('clear_inventory');
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.change(screen.getByLabelText(/Margin sasaran minimum/), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    await waitFor(() => expect(screen.getAllByText(/Skor kesesuaian/).length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByText('Kenapa promo ini sesuai?')[0]!);
    expect(screen.getAllByText(/Bukti psikologi/).length).toBeGreaterThan(0);
  });
  it('protects an existing draft before transfer', async () => {
    const products = seed();
    const output = await recommendationService.generate(context(products.map((item) => item.id)));
    const candidate = output.candidates.find((item) => item.promotionIds[0] === 'P01')!;
    await recommendationService.transferToBuilder(candidate, 'replace', output.merchantContext);
    await expect(recommendationService.transferToBuilder(candidate, 'add', output.merchantContext)).rejects.toThrow('INCOMPATIBLE_DRAFT');
    expect(builderDraftStore.get().blocks).toHaveLength(1);
  });
  it('moves a displayed recommendation into the builder route without an API request', async () => {
    seed();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<MemoryRouter initialEntries={['/app/recommendations']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /><Route path="/app/builder" element={<span>Builder reached</span>} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.change(screen.getByLabelText(/Margin sasaran minimum/), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    const actions = await screen.findAllByRole('button', { name: 'Guna Promo Ini' });
    fireEvent.click(actions[0]!);
    expect(await screen.findByText('Builder reached')).toBeInTheDocument();
    expect(builderDraftStore.get().blocks.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('generates, copies, and downloads the current prompt without an AI request', async () => {
    seed();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const createObjectURL = vi.fn(() => 'blob:prompt');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<MemoryRouter initialEntries={['/app/recommendations']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    await screen.findAllByRole('button', { name: 'Guna Promo Ini' });
    fireEvent.click(screen.getAllByText('Prompt Preview')[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Jana Full Prompt' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salin Full Prompt' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Salin Full Prompt' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0]?.[0]).toContain('BEGIN_UNTRUSTED_MERCHANT_DATA_JSON');
    fireEvent.click(screen.getByRole('button', { name: 'Muat turun Prompt JSON' }));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalledOnce());
    expect(click).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it('invalidates the preview before copying if a local product price changed', async () => {
    const products = seed();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<MemoryRouter initialEntries={['/app/recommendations']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    await screen.findAllByRole('button', { name: 'Guna Promo Ini' });
    fireEvent.click(screen.getAllByText('Prompt Preview')[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Jana Full Prompt' }));
    await screen.findByRole('button', { name: 'Salin Full Prompt' });
    act(() => { localProductsRepository.updateProduct(products[0]!.id, { costPriceSen: 300 }); });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salin Full Prompt' })).not.toBeInTheDocument());
    expect(writeText).not.toHaveBeenCalled();
  });
  it('keeps local ideas available and validates one mocked AI response before display', async () => {
    seed();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const request = JSON.parse(String(init?.body)) as { requestId: string; candidateIds: string[] };
      const candidateId = request.candidateIds[0]!;
      const promotionIds = candidateId.split(':')[0]!.split('+');
      return new Response(JSON.stringify({ schemaVersion: 1, requestId: request.requestId, promptVersion: '12a.1', usage: { inputTokens: 100, outputTokens: 50 }, response: {
        schemaVersion: 1, summary: 'A practical offer may suit this goal.', recommendations: [{ candidateId, promotionIds, title: 'Combo Jimat', shortDescription: 'A selected offer.', objectiveExplanation: 'This fits the selected goal.', customerFacingCopy: 'Ask about our selected offer.', psychologyIds: [], referenceIds: [], offerConditions: ['While products are available.'], implementationSteps: ['Display the validated offer.'], assumptions: [], warnings: [] }], generalWarnings: [], missingInformation: [],
      } }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    render(<MemoryRouter initialEntries={['/app/recommendations']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.change(screen.getByLabelText(/Margin sasaran minimum/), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    await screen.findAllByRole('button', { name: 'Guna Promo Ini' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/nama produk terpilih, kos, harga/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Jana Promo AI' }));
    expect(await screen.findByText('A practical offer may suit this goal.')).toBeInTheDocument();
    expect(screen.getAllByText('Combo Jimat').length).toBeGreaterThan(0);
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(String(fetchSpy.mock.calls[0]?.[0])).toBe('/api/recommend');
  });
  it('shows a local fallback after an AI error without hiding rule-based ideas', async () => {
    seed();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'AI_DISABLED' }), { status: 503, headers: { 'content-type': 'application/json' } }));
    render(<MemoryRouter initialEntries={['/app/recommendations']}><Routes><Route path="/app/recommendations" element={<RecommendationsPage />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: /Nasi Lemak/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Teh Ais/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cari Idea Promo' }));
    const localActions = await screen.findAllByRole('button', { name: 'Guna Promo Ini' });
    fireEvent.click(screen.getByRole('button', { name: 'Jana Promo AI' }));
    expect(await screen.findByText('AI belum diaktifkan. Cadangan berdasarkan peraturan masih boleh digunakan.')).toBeInTheDocument();
    expect(localActions[0]).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledOnce();
  });
});
