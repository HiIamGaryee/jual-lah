import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PromotionsPage from '@/features/promotions/components/PromotionsPage';
import PromotionDetailPage from '@/features/promotions/components/PromotionDetailPage';
import { PromotionIdeaCard } from '@/features/promotions/components/PromotionIdeaCard';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import {
  filterPromotions, validateGoalParam, relatedPromotions, featuredPromotion, DEFAULT_FILTERS,
} from '@/features/promotions/utils/promotion-filters';
import { PUBLIC_PROMOTION_PREVIEWS } from '@/features/promotions/public-preview';
import { calculateProductProfit } from '@/features/products/utils/product-calculations';
import { promotionIllustration } from '@/features/promotions/constants';
import { formatMoney } from '@/utils/money';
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

vi.mock('@/features/promotions/services/promotion-knowledge.service', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('@/features/promotions/services/promotion-knowledge.service')
  >();
  return {
    ...actual,
    fetchPromotionLibrary: vi.fn(),
    // Bypass the module-level cache in tests.
    __resetCache: undefined,
  };
});

import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';

const PROMOTIONS = rawDataset.promotions as PromotionDefinition[];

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
  vi.mocked(fetchPromotionLibrary).mockImplementation(async () =>
    Promise.resolve({
      promotions: PROMOTIONS,
      meta: {
        schemaVersion: 1, datasetVersion: '2026.12.1', promotionCount: 30,
        categoryIds: ['bundle'], salesGoalIds: ['increase_sales_volume'],
      },
    }),
  );
});

describe('dataset fixture integrity (client-side)', () => {
  it('loads 30 promotions with 60 examples', () => {
    expect(PROMOTIONS.length).toBe(30);
    expect(PROMOTIONS.reduce((sum, p) => sum + p.examples.length, 0)).toBe(60);
  });

  it('example financial values are consistent (illustrative, integer sen)', () => {
    for (const p of PROMOTIONS) {
      for (const ex of p.examples) {
        for (const prod of ex.products) {
          expect(Number.isInteger(prod.costSen)).toBe(true);
          expect(Number.isInteger(prod.sellingPriceSen)).toBe(true);
          expect(prod.costSen).toBeGreaterThanOrEqual(0);
          expect(prod.quantity).toBeGreaterThan(0);
        }
        expect(ex.promotionPriceSen).toBeGreaterThanOrEqual(0);
        expect(ex.type).toBe('illustrative');
      }
    }
  });
});

describe('filterPromotions (pure utility)', () => {
  it('returns all 30 with default filters', () => {
    expect(filterPromotions(PROMOTIONS, DEFAULT_FILTERS).length).toBe(30);
  });

  it('searches across all three languages and aliases', () => {
    expect(filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: 'combo' }).map((p) => p.id)).toContain('P01');
    expect(filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: 'Bundle' }).map((p) => p.id)).toContain('P01');
    expect(filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: '买一送一' }).map((p) => p.id)).toContain('P02');
    expect(filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: 'voucher' }).map((p) => p.id)).toContain('P17');
  });

  it('filters by goal, category and business — and combines them', () => {
    const goal = filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, goal: 'clear_inventory' });
    expect(goal.every((p) => p.salesGoalIds.includes('clear_inventory'))).toBe(true);
    const cat = filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, category: 'bundle' });
    expect(cat.every((p) => p.categoryIds.includes('bundle'))).toBe(true);
    const biz = filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, business: 'bakery' });
    expect(biz.every((p) => p.suitableBusinessTypes.includes('bakery'))).toBe(true);
    const combined = filterPromotions(PROMOTIONS, {
      goal: 'clear_inventory', category: 'discount', business: 'food', search: '',
    });
    expect(combined.length).toBeGreaterThan(0);
    expect(
      combined.every(
        (p) =>
          p.salesGoalIds.includes('clear_inventory') &&
          p.categoryIds.includes('discount') &&
          p.suitableBusinessTypes.includes('food'),
      ),
    ).toBe(true);
  });

  it('search is case-insensitive and whitespace-normalized', () => {
    expect(filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: '  COMBO  ' }).length).toBe(
      filterPromotions(PROMOTIONS, { ...DEFAULT_FILTERS, search: 'combo' }).length,
    );
  });
});

describe('validateGoalParam', () => {
  it('accepts valid goal ids and rejects unknown ones', () => {
    expect(validateGoalParam('clear_inventory')).toBe('clear_inventory');
    expect(validateGoalParam('increase_profit')).toBe('increase_profit');
    expect(validateGoalParam('hack')).toBeNull();
    expect(validateGoalParam(null)).toBeNull();
  });
});

describe('relatedPromotions', () => {
  it('returns max 3 deterministic related promotions, excluding self', () => {
    const current = PROMOTIONS[0];
    const related = relatedPromotions(current, PROMOTIONS);
    expect(related.length).toBeLessThanOrEqual(3);
    expect(related.some((p) => p.id === current.id)).toBe(false);
    // Deterministic: same input → same output
    expect(relatedPromotions(current, PROMOTIONS).map((p) => p.id)).toEqual(related.map((p) => p.id));
  });
});

describe('featuredPromotion', () => {
  it('matches the user business type deterministically, falls back to first', () => {
    expect(featuredPromotion(PROMOTIONS, 'food')?.id).toBe('P01');
    expect(featuredPromotion(PROMOTIONS, null)?.id).toBe('P01');
    expect(featuredPromotion([], null)).toBeNull();
  });
});

describe('PromotionsPage', () => {
  it('renders the heading, featured banner, filters and result count with real data', async () => {
    render(
      <MemoryRouter>
        <PromotionsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Idea Promo.' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/idea promo$/i)).toBeInTheDocument();
      expect(screen.getByText('30 idea promo')).toBeInTheDocument();
    });
    // Featured banner renders with business-matched promotion
    expect(screen.getByText('Bukan diskaun saja.')).toBeInTheDocument();
    // Goal filter chips
    expect(screen.getByRole('button', { name: 'Jual Lebih Banyak' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Habiskan Stok' })).toBeInTheDocument();
    cleanup();
  });

  it('search narrows results and shows the empty state', async () => {
    render(
      <MemoryRouter>
        <PromotionsPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('30 idea promo')).toBeInTheDocument());
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'zzzz-not-real' } });
    await waitFor(() => {
      expect(screen.getByText('Tiada promo dijumpai.')).toBeInTheDocument();
    });
    cleanup();
  });

  it('goal filter from the URL preselects and filters (dashboard navigation)', async () => {
    render(
      <MemoryRouter initialEntries={['/app/promotions?goal=clear_inventory']}>
        <PromotionsPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      const count = screen.getByText(/idea promo/).textContent;
      expect(count).not.toBe('30 idea promo');
    });
    const activeChip = screen.getByRole('button', { name: 'Habiskan Stok' });
    expect(activeChip).toHaveAttribute('aria-pressed', 'true');
    cleanup();
  });

  it('reset filters restores the full list', async () => {
    render(
      <MemoryRouter initialEntries={['/app/promotions?goal=clear_inventory']}>
        <PromotionsPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Set Semula Tapisan' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Set Semula Tapisan' }));
    await waitFor(() => expect(screen.getByText('30 idea promo')).toBeInTheDocument());
    cleanup();
  });

  it('shows an error state with retry when the dataset request fails', async () => {
    vi.mocked(fetchPromotionLibrary).mockRejectedValue(new Error('NETWORK'));
    render(
      <MemoryRouter>
        <PromotionsPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText('Tak dapat muatkan idea promo.')).toBeInTheDocument();
    });
    cleanup();
  });
});

describe('PromotionDetailPage', () => {
  it('renders guide, examples, cautions, psychology toggle and CTA for a valid slug', async () => {
    render(
      <MemoryRouter initialEntries={['/app/promotions/combo-jimat']}>
        <Routes>
          <Route path="/app/promotions/:slug" element={<PromotionDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Combo Jimat' })).toBeInTheDocument();
    });
    expect(screen.getByText('Panduan Ringkas')).toBeInTheDocument();
    expect(screen.getByText('Apa promo ini?')).toBeInTheDocument();
    expect(screen.getByText('Contoh Tawaran')).toBeInTheDocument();
    expect(screen.getByText('Apa perlu jaga?')).toBeInTheDocument();

    // Psychology expandable
    const psychToggle = screen.getByRole('button', { name: /Kenapa promo ini boleh menarik pelanggan/ });
    fireEvent.click(psychToggle);
    await waitFor(() => {
      expect(screen.getByText(/Kesan Jangkar/)).toBeInTheDocument();
      expect(screen.getByText(/Pemetaan psikologi masih awal/)).toBeInTheDocument();
    });

    // Use-promotion CTA
    expect(screen.getByRole('button', { name: 'Guna Promo Ini' })).toBeInTheDocument();
    cleanup();
  });

  it('shows a not-found state for an invalid slug (no redirect)', async () => {
    render(
      <MemoryRouter initialEntries={['/app/promotions/not-a-real-slug']}>
        <Routes>
          <Route path="/app/promotions/:slug" element={<PromotionDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText('Promo tidak dijumpai')).toBeInTheDocument();
    });
    expect(screen.getByText(/pautan promo ini tidak sah/i)).toBeInTheDocument();
    cleanup();
  });

  it('references section shows the honest pending state', async () => {
    render(
      <MemoryRouter initialEntries={['/app/promotions/combo-jimat']}>
        <Routes>
          <Route path="/app/promotions/:slug" element={<PromotionDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText(/Rujukan bisnes sebenar belum tersedia/)).toBeInTheDocument();
    });
    cleanup();
  });
});

describe('PromotionIdeaCard', () => {
  it('renders name, description, example and links to the details route', () => {
    render(
      <MemoryRouter>
        <PromotionIdeaCard promotion={PROMOTIONS[0]} index={0} locale="ms" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Combo Jimat')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Combo Jimat/ })).toHaveAttribute('href', '/app/promotions/combo-jimat');
    cleanup();
  });
});

describe('public landing preview', () => {
  it('contains 8 entries projected from the canonical dataset (public fields only)', () => {
    expect(PUBLIC_PROMOTION_PREVIEWS.length).toBe(8);
    for (const preview of PUBLIC_PROMOTION_PREVIEWS) {
      expect(preview.name.ms.length).toBeGreaterThan(0);
      expect(preview.slug).toMatch(/^[a-z0-9-]+$/);
      // No internal builder metadata leaks into the public projection
      expect('configurationFields' in preview).toBe(false);
      expect('psychologyCandidates' in preview).toBe(false);
    }
    expect(PUBLIC_PROMOTION_PREVIEWS[0].id).toBe('P01');
  });
});

describe('shared calculations across modules', () => {
  it('promotion example figures calculate consistently with the product utils', () => {
    // P01 example: cost 250+80=330, price 500+250=750, promo 650 → contribution 320
    const r = calculateProductProfit(330, 650);
    expect(r.profitSen).toBe(320);
    expect(formatMoney(650)).toMatch(/RM\s*6\.50/);
  });

  it('illustration configs resolve for all 30 promotions', () => {
    for (const p of PROMOTIONS) {
      expect(promotionIllustration(p.id)).toBeDefined();
    }
  });
});
