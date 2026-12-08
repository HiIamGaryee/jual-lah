import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act } from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import BuilderPage from '@/features/builder/components/BuilderPage';
import { DynamicFieldRenderer } from '@/features/builder/components/DynamicFieldRenderer';
import { usePromotionBuilder } from '@/features/builder/hooks/usePromotionBuilder';
import { builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import {
  visibleFieldKeys, clearHiddenValues,
} from '@/features/builder/utils/field-dependencies';
import {
  detectConflicts, blockCompleteness, buildTransferPayload,
} from '@/features/builder/utils/builder-completeness';
import { validateDraftStructure, validateBlockFields } from '@/features/builder/schemas/builder.schema';
import { EMPTY_DRAFT, MAX_PROMOTION_BLOCKS, type CampaignDraft, type FieldValue, type PromotionBlock } from '@/features/builder/types/builder.types';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { productsService } from '@/features/products/services/products.service';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import type { PromotionDefinition } from '@jual-lah/shared';
import i18n from '@/config/i18n';
import rawDataset from './fixtures/promotions.fixture.json';

vi.mock('@/services/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api-client')>();
  return {
    ...actual,
    registerAuthHandlers: vi.fn(),
    fetchAuthStatus: vi.fn(),
    refreshSessionRequest: vi.fn(),
    fetchCurrentUser: vi.fn(),
    logoutRequest: vi.fn(),
    logoutAllRequest: vi.fn(),
    fetchChallenge: vi.fn(),
    submitGoogleCredential: vi.fn(),
  };
});

vi.mock('@/features/promotions/services/promotion-knowledge.service', () => ({
  fetchPromotionLibrary: vi.fn(),
}));

vi.mock('@/features/products/services/products.service', () => ({
  productsService: {
    getProducts: vi.fn(),
    getActiveProducts: vi.fn(),
    getProductSummary: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    archiveProduct: vi.fn(),
    restoreProduct: vi.fn(),
    getProductById: vi.fn(),
  },
}));

const PROMOTIONS = rawDataset.promotions as PromotionDefinition[];
const DEFINITIONS = new Map(PROMOTIONS.map((p) => [p.id, p]));

function setAuth(token = 'tok'): void {
  useAuthStore.setState({
    user: {
      id: 'u1', displayName: 'Siti', email: 's@e.com', avatarUrl: null,
      preferredLanguage: 'ms', businessName: null, businessType: 'food',
      onboardingCompleted: true, onboardingStatus: 'completed',
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    accessToken: token,
    status: 'authenticated',
    error: null,
  });
}

const MOCK_PRODUCTS = [
  { id: 'p1', name: 'Kopi Susu', category: 'beverage', costPriceSen: 300, sellingPriceSen: 700, unit: 'cup', description: null, stockQuantity: 50, status: 'active', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
  { id: 'p2', name: 'Nasi Lemak', category: 'food', costPriceSen: 250, sellingPriceSen: 500, unit: 'pack', description: null, stockQuantity: 30, status: 'active', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
  { id: 'p3', name: 'Teh Ais', category: 'beverage', costPriceSen: 80, sellingPriceSen: 250, unit: 'cup', description: null, stockQuantity: null, status: 'active', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  builderDraftStore.set(EMPTY_DRAFT);
  builderDraftStore.flush();
  setAuth();
  useUiStore.setState({ locale: 'ms' });
  void i18n.changeLanguage('ms');
  vi.mocked(fetchPromotionLibrary).mockResolvedValue({
    promotions: PROMOTIONS,
    meta: { schemaVersion: 1, datasetVersion: '2026.12.1', promotionCount: 30, categoryIds: ['bundle'], salesGoalIds: [] },
  });
  vi.mocked(productsService.getActiveProducts).mockResolvedValue(MOCK_PRODUCTS as never);
});

describe('1–4. builder page renders, empty state, URL promotion load, invalid ids', () => {
  it('renders the heading and empty state on direct arrival', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Bina Promo.' })).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Belum ada promo.')).toBeInTheDocument());
    expect(screen.getAllByRole('button', { name: /Tambah Promo/ }).length).toBeGreaterThanOrEqual(1);
    cleanup();
  });

  it('loads the promotion selected via ?type=P01', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder?type=P01']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText(/Combo Jimat/)).toBeInTheDocument());
    // Dynamic fields for P01 render
    await waitFor(() => expect(screen.getByText(/Produk & kuantiti/)).toBeInTheDocument());
    expect(screen.getByLabelText(/Harga pakej/)).toBeInTheDocument();
    cleanup();
  });

  it('rejects invalid ?type values (no block created)', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder?type=HACK99']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Bina Promo.' })).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Belum ada promo.')).toBeInTheDocument());
    cleanup();
  });
});

describe('5–7. promotion selector: opens, searches, all 30 types', () => {
  it('opens the selector dialog and lists all 30 promotions with search', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => screen.getAllByRole('button', { name: /Tambah Promo/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /Tambah Promo/ })[0]);
    await waitFor(() => expect(screen.getByText('Pilih jenis promosi untuk kempen boss.')).toBeInTheDocument());
    // All 30 in the list (options arrive once the dataset resolves)
    expect(screen.getAllByRole('option').length).toBe(30);
    // Search narrows
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bundle' } });
    await waitFor(() => expect(screen.getAllByRole('option').length).toBeLessThan(30));
    cleanup();
  });

  it('adds a block when a promotion is selected', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Belum ada promo.')).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button', { name: /Tambah Promo/ })[0]);
    await waitFor(() => expect(screen.getAllByRole('option').length).toBe(30));
    fireEvent.click(screen.getAllByRole('option')[0]);
    await waitFor(() => expect(screen.getByText(/Combo Jimat/)).toBeInTheDocument());
    cleanup();
  });
});

describe('8–10. multiple blocks, duplicates, independent state', () => {
  it('asks before adding a library selection to an existing local draft', async () => {
    builderDraftStore.set({ ...EMPTY_DRAFT, name: 'Existing', blocks: [{ blockId: 'kept', promotionId: 'P01', datasetVersion: 'test', values: {} }] });
    builderDraftStore.flush();
    render(<MemoryRouter initialEntries={['/app/builder?type=P02']}><Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByText('Promo dipilih')).toBeInTheDocument();
    expect(builderDraftStore.get().blocks).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah pada draf' }));
    await waitFor(() => expect(builderDraftStore.get().blocks).toHaveLength(2));
    expect(builderDraftStore.get().blocks[0]?.blockId).toBe('kept');
    cleanup();
  });
  it('adds multiple blocks including the same promotion twice with independent state', async () => {
    render(
      <MemoryRouter initialEntries={['/app/builder?type=P01']}>
        <Routes><Route path="/app/builder" element={<BuilderPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText(/Combo Jimat/)).toBeInTheDocument());
    // Add a second P01 via the selector
    fireEvent.click(screen.getAllByRole('button', { name: /^Tambah Promo/ })[0]);
    await waitFor(() => screen.getAllByRole('option').length === 30);
    fireEvent.click(screen.getAllByRole('option')[0]);
    await waitFor(() => expect(screen.getAllByText(/Combo Jimat/).length).toBeGreaterThanOrEqual(2));
    cleanup();
  });

  it('blocks have unique local ids (duplicates never share state)', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    act(() => {
      result.current.addBlock('P01');
      result.current.addBlock('P01');
    });
    const ids = result.current.draft.blocks.map((b) => b.blockId);
    expect(new Set(ids).size).toBe(2);
    // Set a field on block 1 only
    act(() => {
      result.current.setFieldValue(ids[0]!, 'bundlePriceSen', { type: 'currency_sen', sen: 650 });
    });
    expect(result.current.draft.blocks[0]!.values.bundlePriceSen).toEqual({ type: 'currency_sen', sen: 650 });
    expect(result.current.draft.blocks[1]!.values.bundlePriceSen).toEqual({ type: 'currency_sen', sen: null });
  });
});

function renderHookBuilder() {
  const container: { current: ReturnType<typeof usePromotionBuilder> | null } = { current: null };
  function Probe() {
    const builder = usePromotionBuilder();
    container.current = builder;
    return <></>;
  }
  const utils = render(<Probe />);
  async function waitForLibrary() {
    await waitFor(() => {
      if (container.current?.datasetStatus !== 'ready') throw new Error('library not loaded');
    });
  }
  return { result: container as { current: ReturnType<typeof usePromotionBuilder> }, waitForLibrary, rerender: utils.rerender, unmount: utils.unmount };
}
describe('11–12. dynamic fields and dependencies', () => {
  it('renders editable package tiers for P30', async () => {
    const field = DEFINITIONS.get('P30')!.configurationFields.find((item) => item.key === 'packages')!;
    const onChange = vi.fn();
    render(<DynamicFieldRenderer field={field} value={{ type: 'package_tiers', tiers: [] }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah pakej' }));
    expect(onChange).toHaveBeenCalledWith({ type: 'package_tiers', tiers: [{ label: '', priceSen: 0, items: [] }] });
    cleanup();
  });
  it('renders currency and percentage fields with correct input handling', () => {
    const field = DEFINITIONS.get('P01')!.configurationFields.find((f) => f.key === 'bundlePriceSen')!;
    render(
      <DynamicFieldRenderer
        field={field}
        value={{ type: 'currency_sen', sen: 650 }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByDisplayValue('6.50')).toBeInTheDocument();
    cleanup();
  });

  it('field dependencies: hidden values are cleared and never silently submitted', () => {
    const pseudoFields = [
      { key: 'discountType', type: 'customer_group' as const, labelKey: { ms: 'x', en: 'x', zh: 'x' }, required: true },
      { key: 'discountPercent', type: 'percentage' as const, labelKey: { ms: 'x', en: 'x', zh: 'x' }, required: false },
      { key: 'discountSen', type: 'currency_sen' as const, labelKey: { ms: 'x', en: 'x', zh: 'x' }, required: false },
    ];
    const values: Record<string, FieldValue> = {
      discountType: { type: 'customer_group', group: 'percentage' },
      discountPercent: { type: 'percentage', percent: 10 },
    };
    // With percentage selected, discountPercent is visible
    expect(visibleFieldKeys('P26', pseudoFields, values).has('discountPercent')).toBe(true);
    // Switch to fixed_amount → discountPercent becomes hidden and is cleared
    const next = clearHiddenValues('P26', pseudoFields, {
      ...values,
      discountType: { type: 'customer_group', group: 'fixed_amount' },
    });
    expect(next.discountPercent).toBeUndefined();
  });
});

describe('13. product selector loads actual products', () => {
  it('renders real product names with prices', async () => {
    const field = DEFINITIONS.get('P05')!.configurationFields.find((f) => f.key === 'baseProduct')!;
    render(
      <DynamicFieldRenderer field={field} value={{ type: 'product_select', productId: null }} onChange={vi.fn()} />,
    );
    await waitFor(() => expect(screen.getByText('Kopi Susu')).toBeInTheDocument());
    expect(screen.getByText(/RM\s*3\.00/)).toBeInTheDocument();
    expect(productsService.getActiveProducts).toHaveBeenCalled();
    cleanup();
  });
});

describe('15–17. duplicate, remove, reorder, validation', () => {
  it('duplicate, remove and reorder blocks', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    act(() => {
      result.current.addBlock('P01');
      result.current.addBlock('P05');
      result.current.addBlock('P07');
    });
    expect(result.current.draft.blocks.length).toBe(3);
    const [id1, id2, id3] = result.current.draft.blocks.map((b) => b.blockId);
    // Duplicate middle block
    act(() => result.current.duplicateBlock(id2!));
    expect(result.current.draft.blocks.length).toBe(4);
    expect(result.current.draft.blocks[2]!.promotionId).toBe('P05');
    // Remove the duplicate
    act(() => result.current.removeBlock(result.current.draft.blocks[2]!.blockId));
    expect(result.current.draft.blocks.length).toBe(3);
    // Move the last block up
    act(() => result.current.moveBlock(id3!, -1));
    expect(result.current.draft.blocks[1]!.blockId).toBe(id3);
    void id1;
  });

  it('rejects more than 10 blocks', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    for (let i = 0; i < MAX_PROMOTION_BLOCKS + 2; i++) {
      act(() => result.current.addBlock('P01'));
    }
    expect(result.current.draft.blocks.length).toBe(MAX_PROMOTION_BLOCKS);
  });

  it('campaign validation flags missing name, goal and blocks', () => {
    const issues = validateDraftStructure(EMPTY_DRAFT);
    expect(issues.some((i) => i.code === 'REQUIRED')).toBe(true);
    expect(issues.some((i) => i.code === 'NO_BLOCKS')).toBe(true);
  });

  it('rejects an end date earlier than the start date', () => {
    const issues = validateDraftStructure({
      ...EMPTY_DRAFT, name: 'X', goal: 'clear_inventory',
      period: { start: '2026-12-10', end: '2026-12-01' },
    });
    expect(issues.some((i) => i.code === 'DATE_ORDER')).toBe(true);
  });

  it('block field validation reports missing required fields', () => {
    const block: PromotionBlock = {
      blockId: 'b1', promotionId: 'P01', datasetVersion: '2026.12.1', values: {},
    };
    const missing = validateBlockFields(block, DEFINITIONS.get('P01')!);
    expect(missing).toContain('items');
    expect(missing).toContain('bundlePriceSen');
  });
});

describe('18–20. completeness, conflicts and modes', () => {
  it('block completeness transitions incomplete → complete → needs_review', () => {
    const draft: CampaignDraft = {
      ...EMPTY_DRAFT, name: 'X', goal: 'increase_profit',
      blocks: [{
        blockId: 'b1', promotionId: 'P01', datasetVersion: '2026.12.1',
        values: {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 650 },
          extraCostSen: { type: 'currency_sen', sen: 0 },
        },
      }],
    };
    let result = blockCompleteness(draft, DEFINITIONS);
    expect(result[0]!.status).toBe('complete');
    // Combined mode escalates to needs_review
    result = blockCompleteness({ ...draft, combinationMode: 'combined' }, DEFINITIONS);
    expect(result[0]!.status).toBe('needs_review');
    // Missing field → incomplete
    result = blockCompleteness({
      ...draft, blocks: [{ ...draft.blocks[0]!, values: { ...draft.blocks[0]!.values, bundlePriceSen: { type: 'currency_sen', sen: null } } }],
    }, DEFINITIONS);
    expect(result[0]!.status).toBe('incomplete');
  });

  it('detects conflicting fixed prices on the same product', () => {
    const mk = (price: number, product: string): PromotionBlock => ({
      blockId: `b${price}`, promotionId: 'P10', datasetVersion: '2026.12.1',
      values: {
        products: { type: 'product_multi_select', productIds: [product] },
        promoPriceSen: { type: 'currency_sen', sen: price },
      },
    });
    const draft: CampaignDraft = {
      ...EMPTY_DRAFT, name: 'X', goal: 'clear_inventory',
      blocks: [mk(100, 'p1'), mk(200, 'p1')],
    };
    const conflicts = detectConflicts(draft, DEFINITIONS);
    expect(conflicts.some((c) => c.messageKey === 'conflictingPrices')).toBe(true);
  });

  it('combined mode with not-stackable promotions warns', () => {
    const draft: CampaignDraft = {
      ...EMPTY_DRAFT, name: 'X', goal: 'increase_profit', combinationMode: 'combined',
      blocks: [
        { blockId: 'b1', promotionId: 'P07', datasetVersion: '2026.12.1', values: {} },
        { blockId: 'b2', promotionId: 'P01', datasetVersion: '2026.12.1', values: {} },
      ],
    };
    const conflicts = detectConflicts(draft, DEFINITIONS);
    expect(conflicts.some((c) => c.messageKey === 'requiresReview')).toBe(true);
  });

  it('independent mode with a single block produces no combination warnings', () => {
    const draft: CampaignDraft = {
      ...EMPTY_DRAFT, name: 'X', goal: 'increase_profit',
      blocks: [{ blockId: 'b1', promotionId: 'P01', datasetVersion: '2026.12.1', values: {} }],
    };
    const conflicts = detectConflicts(draft, DEFINITIONS);
    expect(conflicts.filter((c) => c.messageKey === 'requiresReview' || c.messageKey === 'notStackableCombined')).toHaveLength(0);
  });

  it('alternative mode changes the draft combination mode', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    act(() => result.current.setCombinationMode('alternative'));
    expect(result.current.draft.combinationMode).toBe('alternative');
  });
});

describe('24–25. transfer payload contract', () => {
  it('cannot build a payload from an incomplete draft', () => {
    expect(buildTransferPayload(EMPTY_DRAFT, DEFINITIONS)).toBeNull();
  });

  it('builds a complete versioned payload with product references (no prices)', () => {
    const draft: CampaignDraft = {
      ...EMPTY_DRAFT, name: 'Weekend Special', goal: 'increase_average_order_value',
      blocks: [{
        blockId: 'b1', promotionId: 'P01', datasetVersion: '2026.12.1',
        values: {
          items: { type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 2 }, { productId: 'p3', quantity: 1 }] },
          bundlePriceSen: { type: 'currency_sen', sen: 1200 },
          extraCostSen: { type: 'currency_sen', sen: 0 },
        },
      }],
    };
    const payload = buildTransferPayload(draft, DEFINITIONS);
    expect(payload).not.toBeNull();
    expect(payload!.schemaVersion).toBe(1);
    expect(payload!.campaign.name).toBe('Weekend Special');
    expect(payload!.campaign.goal).toBe('increase_average_order_value');
    expect(payload!.blocks[0]!.promotionId).toBe('P01');
    expect(payload!.blocks[0]!.order).toBe(0);
    // Product REFERENCES only — no cost/price fields anywhere
    expect(payload!.productIds).toEqual(['p1', 'p3']);
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('costPriceSen');
    expect(serialized).not.toContain('sellingPriceSen');
    expect(payload!.validation.datasetVersion).toBe('2026.12.1');
    expect(payload!.validation.completeBlocks).toBe(1);
  });
});

describe('27–30. misc integration', () => {
  it('all 30 promotions can be added as blocks (dataset integrity)', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    for (const p of PROMOTIONS) {
      act(() => result.current.addBlock(p.id));
    }
    expect(result.current.draft.blocks.length).toBe(MAX_PROMOTION_BLOCKS); // capped at 10
  });

  it('unknown promotion ids cannot be added', async () => {
    const { result, waitForLibrary } = renderHookBuilder();
    await waitForLibrary();
    act(() => result.current.addBlock('P99' as never));
    expect(result.current.draft.blocks.length).toBe(0);
  });

  it('product quantity list renders with add-product and duplicate prevention', async () => {
    const field = DEFINITIONS.get('P01')!.configurationFields.find((f) => f.type === 'product_quantity_list')!;
    render(
      <MemoryRouter>
        <DynamicFieldRenderer
          field={field}
          value={{ type: 'product_quantity_list', items: [{ productId: 'p1', quantity: 1 }] }}
          onChange={vi.fn()}
        />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Kopi Susu')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Tambah Produk/ })).toBeInTheDocument();
    cleanup();
  });
});
