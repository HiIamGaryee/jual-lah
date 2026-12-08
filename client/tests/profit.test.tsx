import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProfitCheckPage from '@/features/profit/components/ProfitCheckPage';
import ProfitSimulatorPage from '@/features/profit/components/ProfitSimulatorPage';
import ComparePage from '@/features/profit/components/ComparePage';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { productsService } from '@/features/products/services/products.service';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { profitService } from '@/features/profit/services/profit.service';
import { builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import { EMPTY_DRAFT } from '@/features/builder/types/builder.types';
import { formatMoney } from '@/utils/money';
import { minimumTargetRevenueEquivalent } from '@/features/profit/utils/financial-display';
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

vi.mock('@/features/profit/services/profit.service', () => ({
  profitService: {
    evaluate: vi.fn(),
    simulateSimple: vi.fn(),
    simulate: vi.fn(),
    compare: vi.fn(),
  },
}));

const MOCK_PRODUCTS = [
  { id: 'p1', name: 'Kopi Susu', category: 'beverage', costPriceSen: 300, sellingPriceSen: 700, unit: 'cup', description: null, stockQuantity: 50, status: 'active', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
  { id: 'p2', name: 'Kek Coklat', category: 'bakery', costPriceSen: 500, sellingPriceSen: 900, unit: 'slice', description: null, stockQuantity: 10, status: 'active', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
];

const DRAFT = {
  ...EMPTY_DRAFT,
  name: 'Combo Petang',
  goal: 'increase_average_order_value' as const,
  blocks: [{
    blockId: 'blk-1',
    promotionId: 'P01' as const,
    datasetVersion: '2026.12.1',
    values: {
      items: { type: 'product_quantity_list' as const, items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
      bundlePriceSen: { type: 'currency_sen' as const, sen: 1400 },
      extraCostSen: { type: 'currency_sen' as const, sen: 0 },
    },
  }],
};

const EVALUATION_RESPONSE = {
  result: {
    status: 'calculated' as const,
    currency: 'MYR' as const,
    normalMerchandiseValueSen: 1600,
    discountSen: 200,
    revenueSen: 1400,
    costBreakdown: { paidProductsSen: 800, freeProductsSen: 0, additionalVariableCostsSen: 0, totalVariableCostSen: 800 },
    contributionSen: 600,
    contributionMarginBps: 4286,
    customerSavingsSen: 200,
    giftRetailValueSen: null,
    breakEvenRevenueSen: 800,
    minimumTargetRevenueSen: 1067,
    contributionStatus: 'positive' as const,
    targetMarginStatus: 'meets_target' as const,
    warnings: [{ code: 'BELOW_TARGET_MARGIN', severity: 'warning' as const, messageKey: 'belowTargetMargin' }],
    evaluationTrace: [
      { stage: 4, stageKey: 'price_override', explanationKey: 'bundlePriceApplied' },
      { stage: 12, stageKey: 'contribution', explanationKey: 'contributionDerived' },
    ],
  },
  volumeCompensation: {
    baselineTransactionCount: 50,
    baselineContributionSen: 40000,
    requiredPromotionTransactions: 67,
    additionalTransactions: 17,
    volumeIncreasePercent: 34,
    messageKey: 'volumeCompensationRequired',
  },
  blockOutcomes: [{ blockId: 'blk-1', promotionId: 'P01', outcome: { status: 'applied' } }],
};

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

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  setAuth();
  useUiStore.setState({ locale: 'ms' });
  void i18n.changeLanguage('ms');
  builderDraftStore.set(EMPTY_DRAFT);
  vi.mocked(fetchPromotionLibrary).mockResolvedValue({
    promotions: rawDataset.promotions as never,
    meta: { schemaVersion: 1, datasetVersion: '2026.12.1', promotionCount: 30, categoryIds: [], salesGoalIds: [] },
  });
  vi.mocked(productsService.getActiveProducts).mockResolvedValue(MOCK_PRODUCTS as never);
  vi.mocked(profitService.evaluate).mockResolvedValue(EVALUATION_RESPONSE as never);
  vi.mocked(profitService.simulateSimple).mockResolvedValue(EVALUATION_RESPONSE as never);
  vi.mocked(profitService.compare).mockResolvedValue({
    scenarios: [
      { scenarioId: 's1', label: 'Senario 1', result: EVALUATION_RESPONSE.result, volumeCompensation: EVALUATION_RESPONSE.volumeCompensation },
      { scenarioId: 's2', label: 'Senario 2', result: { ...EVALUATION_RESPONSE.result, contributionSen: 100 }, volumeCompensation: null },
    ],
    indicators: {
      highestContributionScenarioId: 's1',
      highestMarginScenarioId: 's1',
      lowestPaymentScenarioId: 's2',
      largestSavingsScenarioId: 's1',
      meetsTargetMarginScenarioIds: ['s1'],
    },
    differingContents: false,
  } as never);
});

describe('1. profit-check page renders with the draft', () => {
  it('shows campaign name, blocks and calculation controls', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Combo Petang')).toBeInTheDocument();
    expect(screen.getByText('Semak Untung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Kira Sekarang/ })).toBeInTheDocument();
    cleanup();
  });

  it('calculate calls the local service with the draft payload and renders results', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => {
      expect(profitService.evaluate).toHaveBeenCalledWith(expect.objectContaining({
        campaignName: 'Combo Petang',
        promotionBlocks: [{ blockId: 'blk-1', promotionId: 'P01', values: expect.any(Object) }],
      }));
    });
    await waitFor(() => {
      expect(screen.getByText('Keputusan Kewangan')).toBeInTheDocument();
      expect(screen.getByText(/RM\s*6\.00/)).toBeInTheDocument(); // contribution 600
      expect(screen.getAllByText(/Margin/i).length).toBeGreaterThanOrEqual(1);
    });
    cleanup();
  });

  it('renders the volume compensation message with real numbers', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => {
      expect(screen.getByText(/sekurang-kurangnya 67 set/)).toBeInTheDocument();
      expect(screen.getByText(/50 set pada harga biasa/)).toBeInTheDocument();
    });
    // Mathematical-requirement disclosure
    expect(screen.getByText(/bukan ramalan jualan/i)).toBeInTheDocument();
    cleanup();
  });

  it('shows financial warnings with icon + text', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => {
      expect(screen.getByText(/Margin di bawah sasaran/)).toBeInTheDocument();
    });
    cleanup();
  });

  it('trace breakdown expands on demand', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => screen.getByRole('button', { name: /Tengok pecahan kiraan/ }));
    expect(screen.queryByText('Pecahan Kiraan')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tengok pecahan kiraan/ }));
    await waitFor(() => expect(screen.getByText('Pecahan Kiraan')).toBeInTheDocument());
    cleanup();
  });

  it('missing draft shows the honest recovery state (no fabrication)', () => {
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Tiada tetapan promo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Kembali ke Bina Promo/ })).toBeInTheDocument();
    // No fake results
    expect(screen.queryByText('Keputusan Kewangan')).not.toBeInTheDocument();
    cleanup();
  });
});

describe('2. profit simulator page', () => {
  it('renders the workflow and calls the local service engine', async () => {
    render(
      <MemoryRouter initialEntries={['/app/profit']}>
        <Routes><Route path="/app/profit" element={<ProfitSimulatorPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Simulator Untung')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Kopi Susu')).toBeInTheDocument());
    // select a product
    fireEvent.click(screen.getByRole('option', { name: /Kopi Susu/ }));
    fireEvent.change(screen.getByLabelText(/Harga promo dicadangkan/i), { target: { value: '6.00' } });
    fireEvent.click(screen.getByRole('button', { name: /Kira Untung/ }));
    await waitFor(() => {
      expect(profitService.simulateSimple).toHaveBeenCalledWith(expect.objectContaining({
        products: [{ productId: 'p1', quantity: 1 }],
        proposedPriceSen: 600,
      }));
    });
    cleanup();
  });

  it('shows the empty state when the merchant has no products', async () => {
    vi.mocked(productsService.getActiveProducts).mockResolvedValue([]);
    render(
      <MemoryRouter initialEntries={['/app/profit']}>
        <Routes><Route path="/app/profit" element={<ProfitSimulatorPage />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Boss belum tambah produk lagi.')).toBeInTheDocument());
    cleanup();
  });
});

describe('3. compare page', () => {
  it('manages scenarios and renders comparison results with indicators', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/compare']}>
        <Routes><Route path="/app/compare" element={<ComparePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Banding Promo.')).toBeInTheDocument();
    // one scenario by default; add another
    fireEvent.click(screen.getByRole('button', { name: /Tambah Senario/ }));
    await waitFor(() => expect(screen.getAllByRole('spinbutton').length).toBe(2));
    // run compare
    fireEvent.click(screen.getByRole('button', { name: /Banding Sekarang/ }));
    await waitFor(() => {
      expect(screen.getAllByText('Senario 1').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Senario 2').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Untung tertinggi')).toBeInTheDocument();
      expect(screen.getByText('Kos vs Untung')).toBeInTheDocument(); // chart title
    });
    cleanup();
  });

  it('duplicate and remove scenario controls work', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/compare']}>
        <Routes><Route path="/app/compare" element={<ComparePage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Tambah Senario/ }));
    await waitFor(() => expect(screen.getAllByRole('spinbutton').length).toBe(2));
    // remove the second scenario
    fireEvent.click(screen.getAllByRole('button', { name: /Buang senario/ })[1]);
    await waitFor(() => expect(screen.getAllByRole('spinbutton').length).toBe(1));
    cleanup();
  });

  it('missing draft shows the recovery state', () => {
    render(
      <MemoryRouter initialEntries={['/app/compare']}>
        <Routes><Route path="/app/compare" element={<ComparePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Tiada tetapan promo')).toBeInTheDocument();
    cleanup();
  });
});

describe('4. financial display utils', () => {
  it('formatMoney renders RM values consistently', () => {
    expect(formatMoney(600)).toMatch(/RM\s*6\.00/);
    expect(formatMoney(1400)).toMatch(/RM\s*14\.00/);
  });

  it('minimumTargetRevenue mirrors the engine formula', () => {
    expect(minimumTargetRevenueEquivalent(800, 2500)).toBe(1067);
    expect(minimumTargetRevenueEquivalent(920, 3429)).toBe(1401);
    expect(minimumTargetRevenueEquivalent(800, 10000)).toBeNull();
  });
});

describe('5. stale result handling', () => {
  it('marks results outdated when inputs change', async () => {
    builderDraftStore.set(DRAFT);
    render(
      <MemoryRouter initialEntries={['/app/profit-check']}>
        <Routes><Route path="/app/profit-check" element={<ProfitCheckPage />} /></Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => expect(screen.getByText('Keputusan Kewangan')).toBeInTheDocument());
    // Change the baseline input → existing result becomes outdated
    const baselineInput = screen.getByLabelText(/Berapa set pada harga biasa/i);
    fireEvent.change(baselineInput, { target: { value: '60' } });
    await waitFor(() => expect(screen.queryByText('Keputusan Kewangan')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Kira Sekarang/ }));
    await waitFor(() => expect(profitService.evaluate).toHaveBeenCalledTimes(2));
    cleanup();
  });
});
