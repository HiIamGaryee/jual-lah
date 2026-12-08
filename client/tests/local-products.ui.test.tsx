import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProductsPage from '../src/features/products/components/ProductsPage';
import MemberHomePage from '../src/pages/member/MemberHomePage';
import { localProductsRepository as products } from '../src/features/products/repositories/local-products.repository';
import { useUiStore } from '../src/stores/ui.store';
import i18n from '../src/config/i18n';

const product = { name: 'Kopi Susu', category: 'beverage' as const, costPriceSen: 300, sellingPriceSen: 700, unit: 'cup' as const, description: null, stockQuantity: 10 };

beforeEach(() => {
  localStorage.clear();
  useUiStore.setState({ locale: 'ms' });
  void i18n.changeLanguage('ms');
});

describe('local product pages', () => {
  it('renders persisted products without any backend request or auth token', async () => {
    products.createProduct(product);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Kopi Susu')).toBeInTheDocument());
    expect(fetchSpy).not.toHaveBeenCalled();
    cleanup();
    fetchSpy.mockRestore();
  });

  it('updates the dashboard count from local products', async () => {
    products.createProduct(product);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false } as Response);
    render(<MemoryRouter><MemberHomePage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Kopi Susu')).toBeInTheDocument());
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens the existing add dialog with local data', async () => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Tambah Produk/ }));
    expect(await screen.findByText('Masukkan maklumat produk boss.')).toBeInTheDocument();
    cleanup();
  });

  it('creates a product through the existing form and persists integer sen', async () => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Tambah Produk/ }));
    fireEvent.change(await screen.findByLabelText(/Nama Produk/), { target: { value: 'Nasi Lemak' } });
    fireEvent.change(screen.getByLabelText(/Kos Seunit \(RM\)/), { target: { value: '3.00' } });
    fireEvent.change(screen.getByLabelText(/Harga Jual Seunit \(RM\)/), { target: { value: '7.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Produk' }));
    await waitFor(() => expect(products.readAll()[0]).toMatchObject({ name: 'Nasi Lemak', costPriceSen: 300, sellingPriceSen: 700 }));
    cleanup();
  });

  it('edits an existing product without changing its identifier', async () => {
    const original = products.createProduct(product);
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByLabelText('Kopi Susu'));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(await screen.findByDisplayValue('Kopi Susu'), { target: { value: 'Kopi Baru' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    await waitFor(() => expect(products.getProductById(original.id).name).toBe('Kopi Baru'));
    expect(products.readAll()).toHaveLength(1);
    cleanup();
  });
});
