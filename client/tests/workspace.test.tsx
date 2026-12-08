import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OnboardingDialog } from '@/components/onboarding/OnboardingDialog';
import SettingsPage from '@/pages/member/SettingsPage';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { STORAGE_KEYS, writeVersioned } from '@/services/storage.service';
import { BUSINESS_CATEGORIES } from '@/constants/business-categories';
import { updateProfile, updatePreferences, completeOnboarding } from '@/services/api-client';
import type { AuthUser } from '@/features/auth/types/auth.types';
import i18n from '@/config/i18n';
import { createBackup } from '@/services/backup.service';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';

vi.mock('@/services/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api-client')>();
  return {
    ...actual,
    updateProfile: vi.fn(),
    updatePreferences: vi.fn(),
    completeOnboarding: vi.fn(),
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

const USER: AuthUser = {
  id: 'u1',
  displayName: 'Siti Nurhaliza',
  email: 'siti@example.com',
  avatarUrl: null,
  preferredLanguage: 'ms',
  businessName: null,
  businessType: null,
  onboardingCompleted: false,
  onboardingStatus: null,
  createdAt: '2026-12-01T00:00:00.000Z',
};

function withAuth(user: AuthUser, token = 'tok'): void {
  useAuthStore.setState({ user, accessToken: token, status: 'authenticated', error: null });
}

describe('OnboardingDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    withAuth({ ...USER });
    useWorkspaceStore.setState({
      workspace: { workspaceId: 'b4ac06e2-97b4-43b6-b80f-cb0618911be2', displayName: 'Boss', businessName: '', businessType: null, preferredLanguage: 'ms', onboardingStatus: 'pending', primarySalesGoal: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
      persistenceStatus: 'missing',
    });
    void i18n.changeLanguage('ms');
  });

  it('renders the heading, subtitle and category grid', () => {
    render(
      <OnboardingDialog />,
    );
    expect(screen.getByText('Kenali bisnes boss.')).toBeInTheDocument();
    expect(screen.getByText(/cadangkan promo yang lebih sesuai/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Nama Bisnes')).toBeInTheDocument();
    // 10 selectable category cards
    expect(screen.getAllByRole('button', { pressed: false }).length).toBeGreaterThanOrEqual(10);
    expect(screen.getByRole('combobox', { name: 'Matlamat jualan utama' })).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();
    const food = screen.getByRole('button', { name: 'Makanan' });
    expect(food).toHaveClass('min-h-[88px]', 'min-w-0', 'p-3', 'rounded-2xl', 'text-[13px]');
    expect(food.parentElement).toHaveClass('grid-cols-[repeat(2,minmax(0,1fr))]', 'min-[440px]:grid-cols-[repeat(3,minmax(0,1fr))]', 'gap-2.5');
    for (const icon of ['utensils', 'cup-soda', 'cake-slice', 'shirt', 'gem', 'shopping-basket', 'sparkles', 'scissors', 'briefcase-business', 'store']) {
      expect(document.querySelector(`.lucide-${icon}`)).toBeInTheDocument();
    }
    cleanup();
  });

  it('persists completion with business name and category', async () => {
    render(<OnboardingDialog />);
    fireEvent.change(screen.getByLabelText('Nama Bisnes'), { target: { value: 'Gerai Kak Siti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Makanan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(useWorkspaceStore.getState().workspace.onboardingStatus).toBe('completed'));
    expect(useWorkspaceStore.getState().workspace.businessName).toBe('Gerai Kak Siti');
    expect(useWorkspaceStore.getState().workspace.businessType).toBe('food');
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toContain('Gerai Kak Siti');
    cleanup();
  });

  it('persists skipped onboarding without an API call', async () => {
    render(<OnboardingDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Langkau' }));
    await waitFor(() => expect(useWorkspaceStore.getState().workspace.onboardingStatus).toBe('skipped'));
    expect(completeOnboarding).not.toHaveBeenCalled();
    cleanup();
  });

  it('toggles category selection off when re-selected', () => {
    render(
      <OnboardingDialog />,
    );
    const food = screen.getByRole('button', { name: 'Makanan' });
    fireEvent.click(food);
    expect(food).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(food);
    expect(food).toHaveAttribute('aria-pressed', 'false');
    cleanup();
  });

  it('keeps all six goals in the Radix menu and saves the selected identifier', async () => {
    render(<OnboardingDialog />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Matlamat jualan utama' }));
    expect(await screen.findAllByRole('option')).toHaveLength(7);
    fireEvent.click(screen.getByRole('option', { name: 'Tambah Nilai Pembelian' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(useWorkspaceStore.getState().workspace.primarySalesGoal).toBe('increase_average_order_value'));
    cleanup();
  });
});

describe('SettingsPage local workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    const workspace = { ...useWorkspaceStore.getState().workspace, displayName: 'Siti', businessName: 'Gerai Kak Siti', businessType: 'food' as const, preferredLanguage: 'ms' as const, onboardingStatus: 'completed' as const };
    writeVersioned(STORAGE_KEYS.workspace, workspace);
    useWorkspaceStore.setState({ workspace, persistenceStatus: 'saved' });
    useUiStore.setState({ locale: 'ms' });
    void i18n.changeLanguage('ms');
  });

  it('renders profile, language and local storage information without a Google identity', async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    expect(screen.getByDisplayValue('Siti')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Gerai Kak Siti')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
    expect(screen.queryByText('Disahkan oleh Google')).not.toBeInTheDocument();
    expect(screen.getByText(/Storan tempatan/)).toBeInTheDocument();
    cleanup();
  });

  it('persists profile changes locally', async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/nama paparan/i), { target: { value: 'Siti Baru' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(useWorkspaceStore.getState().workspace.displayName).toBe('Siti Baru'));
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toContain('Siti Baru');
    expect(useWorkspaceStore.getState().workspace.onboardingStatus).toBe('completed');
    expect(updateProfile).not.toHaveBeenCalled();
    cleanup();
  });

  it('persists language changes without the API', async () => {
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    await waitFor(() => expect(useUiStore.getState().locale).toBe('en'));
    expect(useWorkspaceStore.getState().workspace.preferredLanguage).toBe('en');
    expect(updatePreferences).not.toHaveBeenCalled();
    cleanup();
  });

  it('previews a validated backup and requires confirmation before replacing products', async () => {
    const original = localProductsRepository.createProduct({ name: 'Kuih', category: 'bakery', costPriceSen: 100, sellingPriceSen: 200, unit: 'piece', description: null, stockQuantity: null });
    const backup = createBackup();
    localProductsRepository.deleteProduct(original.id);
    render(<MemoryRouter><SettingsPage /></MemoryRouter>);
    const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => JSON.stringify(backup) });
    fireEvent.change(screen.getByLabelText('Import sandaran'), { target: { files: [file] } });
    expect(await screen.findByText('Gantikan data perniagaan tempatan?')).toBeInTheDocument();
    expect(localProductsRepository.readAll()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Sahkan' }));
    await waitFor(() => expect(localProductsRepository.readAll()).toHaveLength(1));
    cleanup();
  });
});

describe('business categories constant', () => {
  it('matches the server-validated category ids', () => {
    const ids = BUSINESS_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual([
      'food', 'beverage', 'bakery', 'clothing', 'accessories',
      'grocery', 'beauty', 'handmade', 'services', 'other',
    ]);
  });
});
