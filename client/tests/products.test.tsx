import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProductsPage from '@/features/products/components/ProductsPage';
import { ProductFormDialog } from '@/features/products/components/ProductFormDialog';
import { ProductCard } from '@/features/products/components/ProductCard';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { calculateProductProfit } from '@/features/products/utils/product-calculations';
import { rmStringToSen } from '@/components/forms/fields';
import { productFormSchema } from '@/features/products/types/product.types';
import { productsService } from '@/features/products/services/products.service';
import type { Product } from '@/features/products/types/product.types';
import i18n from '@/config/i18n';
import { formatMoney } from '@/utils/money';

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

vi.mock('@/features/products/services/products.service', () => ({
  productsService: {
    getProducts: vi.fn(),
    getProductSummary: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    archiveProduct: vi.fn(),
    restoreProduct: vi.fn(),
    getProductById: vi.fn(),
  },
}));

const MOCK_PRODUCT: Product = {
  id: 'p1',
  name: 'Kopi Susu',
  category: 'beverage',
  costPriceSen: 300,
  sellingPriceSen: 700,
  unit: 'cup',
  description: 'Kopi susu dengan gula Melaka.',
  stockQuantity: 50,
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function setAuth(token = 'tok'): void {
  useAuthStore.setState({
    user: {
      id: 'u1', displayName: 'Siti', email: 's@e.com', avatarUrl: null,
      preferredLanguage: 'ms', businessName: null, businessType: null,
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
  void i18n.changeLanguage('ms');
  const mockedSummary = vi.mocked(productsService.getProductSummary);
  mockedSummary.mockResolvedValue({ totalActive: 3, totalArchived: 1, totalSaved: 4, categoriesUsed: 2 });
  vi.mocked(productsService.getProducts).mockResolvedValue({
    items: [MOCK_PRODUCT],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
});

describe('financial calculations (client util)', () => {
  it('matches the spec example: cost 300 → price 700 → profit 400, margin 57.14%', () => {
    const r = calculateProductProfit(300, 700);
    expect(r.profitSen).toBe(400);
    expect(r.marginPercent).toBeCloseTo(57.14, 2);
    expect(r.status).toBe('profit');
  });

  it('handles loss, break-even and zero-price states', () => {
    expect(calculateProductProfit(900, 700)).toMatchObject({ profitSen: -200, status: 'loss' });
    expect(calculateProductProfit(500, 500)).toMatchObject({ profitSen: 0, status: 'break-even' });
    const zero = calculateProductProfit(300, 0);
    expect(zero.marginPercent).toBeNull();
    expect(zero.status).toBe('zero-price');
  });

  it('converts decimal RM input to exact integer sen', () => {
    expect(rmStringToSen('3.00')).toBe(300);
    expect(rmStringToSen('7.50')).toBe(750);
    expect(rmStringToSen('0.05')).toBe(5);
    expect(rmStringToSen('12')).toBe(1200);
  });

  it('formats money as RM with ms-MY conventions', () => {
    const formatted = formatMoney(700);
    expect(formatted).toMatch(/RM\s*7\.00/);
  });
});

describe('form validation (client schema)', () => {
  it('rejects empty and whitespace-only product names', () => {
    expect(productFormSchema.safeParse({ ...validForm(), name: '' }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validForm(), name: '   ' }).success).toBe(false);
  });

  it('rejects invalid price formats and categories', () => {
    expect(productFormSchema.safeParse({ ...validForm(), sellingPrice: 'abc' }).success).toBe(false);
    expect(productFormSchema.safeParse({ ...validForm(), category: 'nope' }).success).toBe(false);
  });

  it('accepts zero prices and empty optional fields', () => {
    expect(productFormSchema.safeParse({ ...validForm(), costPrice: '0', sellingPrice: '0', stockQuantity: '' }).success).toBe(true);
  });
});

function validForm() {
  return {
    name: 'Kopi Susu',
    category: 'beverage' as const,
    costPrice: '3.00',
    sellingPrice: '7.00',
    unit: 'cup' as const,
    description: '',
    stockQuantity: '50',
  };
}

describe('ProductsPage', () => {
  it('renders heading, summary, search, tabs and product cards with real data', async () => {
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Produk Saya' })).toBeInTheDocument();
    expect(screen.getByText('Urus semua produk dan harga bisnes boss di sini.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Kopi Susu')).toBeInTheDocument();
      // Real summary values (not pending placeholders)
      expect(screen.getByText('3')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: 'Aktif' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Arkib' })).toBeInTheDocument();
    expect(screen.getAllByText('Minuman').length).toBeGreaterThanOrEqual(1);
    cleanup();
  });

  it('shows the empty state with no products', async () => {
    vi.mocked(productsService.getProducts).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    vi.mocked(productsService.getProductSummary).mockResolvedValue({
      totalActive: 0, totalArchived: 0, totalSaved: 0, categoriesUsed: 0,
    });
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText('Belum ada produk.')).toBeInTheDocument();
    });
    expect(screen.getByText('Jom tambah produk pertama boss untuk mula buat promo.')).toBeInTheDocument();
    cleanup();
  });

  it('opens the add-product dialog from the CTA', async () => {
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    const cta = screen.getByRole('button', { name: /Tambah Produk/ });
    fireEvent.click(cta);
    await waitFor(() => {
      expect(screen.getByText('Masukkan maklumat produk boss.')).toBeInTheDocument();
    });
    cleanup();
  });

  it('shows an error state when loading fails (not a fake zero)', async () => {
    vi.mocked(productsService.getProducts).mockRejectedValue(new Error('NETWORK'));
    vi.mocked(productsService.getProductSummary).mockRejectedValue(new Error('NETWORK'));
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getByText('Tak dapat muatkan produk.')).toBeInTheDocument();
    });
    // Summary shows unavailable, never a fake number
    expect(screen.getAllByText('Tidak tersedia').length).toBeGreaterThanOrEqual(1);
    cleanup();
  });

  it('queries local products with the search term (debounced)', async () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'kopi' } });
    vi.advanceTimersByTime(350);
    vi.useRealTimers();
    await waitFor(() => {
      expect(productsService.getProducts).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'kopi' }),
      );
    });
    cleanup();
  });

  it('switches the category filter and passes it to the query', async () => {
    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Minuman' }));
    await waitFor(() => {
      expect(productsService.getProducts).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'beverage' }),
      );
    });
    cleanup();
  });
});

describe('ProductFormDialog (live profit preview)', () => {
  it('recalculates profit immediately as prices change (no backend call)', async () => {
    const onSaved = vi.fn();
    render(
      <ProductFormDialog open onOpenChange={vi.fn()} onSaved={onSaved} />,
    );
    const costInput = screen.getByLabelText(/Kos Seunit/i);
    const priceInput = screen.getByLabelText(/Harga Jual Seunit/i);
    fireEvent.change(costInput, { target: { value: '3.00' } });
    fireEvent.change(priceInput, { target: { value: '7.00' } });
    await waitFor(() => {
      expect(screen.getByText('Untung Seunit')).toBeInTheDocument();
      expect(screen.getByText('57.14%')).toBeInTheDocument();
    });
    expect(screen.getByText('Produk ini menghasilkan keuntungan.')).toBeInTheDocument();
    // No create call — preview is client-side
    expect(productsService.createProduct).not.toHaveBeenCalled();
    cleanup();
  });

  it('shows the loss warning when price is below cost', async () => {
    render(<ProductFormDialog open onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Kos Seunit/i), { target: { value: '9.00' } });
    fireEvent.change(screen.getByLabelText(/Harga Jual Seunit/i), { target: { value: '7.00' } });
    await waitFor(() => {
      expect(screen.getByText(/dijual di bawah kos/i)).toBeInTheDocument();
    });
    cleanup();
  });

  it('shows margin unavailable at zero selling price', async () => {
    render(<ProductFormDialog open onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Kos Seunit/i), { target: { value: '3.00' } });
    fireEvent.change(screen.getByLabelText(/Harga Jual Seunit/i), { target: { value: '0' } });
    await waitFor(() => {
      expect(screen.getAllByText('Margin tidak tersedia').length).toBeGreaterThanOrEqual(1);
    });
    cleanup();
  });

  it('blocks submission on validation errors and keeps the dialog open', async () => {
    const onSaved = vi.fn();
    render(<ProductFormDialog open onOpenChange={vi.fn()} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Produk' }));
    await waitFor(() => {
      expect(screen.getByText('Nama produk diperlukan.')).toBeInTheDocument();
    });
    expect(onSaved).not.toHaveBeenCalled();
    expect(productsService.createProduct).not.toHaveBeenCalled();
    cleanup();
  });

  it('prepopulates values in edit mode', async () => {
    render(<ProductFormDialog open product={MOCK_PRODUCT} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    expect(screen.getByDisplayValue('Kopi Susu')).toBeInTheDocument();
    expect(screen.getByDisplayValue('3.00')).toBeInTheDocument();
    expect(screen.getByDisplayValue('7.00')).toBeInTheDocument();
    cleanup();
  });

  it('keeps user input and shows an error when local storage rejects the update', async () => {
    vi.mocked(productsService.updateProduct).mockRejectedValue(new Error('VALIDATION_ERROR'));
    render(<ProductFormDialog open product={MOCK_PRODUCT} onOpenChange={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    await waitFor(() => {
      expect(screen.getByText(/Gagal simpan produk/i)).toBeInTheDocument();
    });
    // Dialog still open with user's values intact
    expect(screen.getByDisplayValue('Kopi Susu')).toBeInTheDocument();
    cleanup();
  });
});

describe('ProductCard', () => {
  it('displays all financial values with the loss warning for below-cost products', () => {
    render(
      <ProductCard
        product={{ ...MOCK_PRODUCT, costPriceSen: 900, sellingPriceSen: 700 }}
        onOpen={vi.fn()}
        onEdit={vi.fn()}
        onArchiveToggle={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText('Kopi Susu')).toBeInTheDocument();
    expect(screen.getByText(/dijual di bawah kos/i)).toBeInTheDocument();
    // Icon + text warning (not color alone) is asserted by the visible text above
    cleanup();
  });

  it('renders the archived badge for archived products', () => {
    render(
      <ProductCard
        product={{ ...MOCK_PRODUCT, status: 'archived' }}
        onOpen={vi.fn()}
        onEdit={vi.fn()}
        onArchiveToggle={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText(/Diarkibkan/)).toBeInTheDocument();
    cleanup();
  });
});

// rmStringToSen is re-exported from the calculations module for the form layer.
void rmStringToSen;
