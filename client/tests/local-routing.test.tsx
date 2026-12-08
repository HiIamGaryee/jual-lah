import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { MemberLayout } from '../src/layouts/member-layout';
import { useWorkspaceStore, type LocalWorkspace } from '../src/stores/workspace.store';
import { STORAGE_KEYS } from '../src/services/storage.service';
import { safeMemberRedirect, validateMemberDestination } from '../src/features/auth/utils/safe-redirect';
import { LegacyLoginRedirect, LegacyOnboardingRedirect } from '../src/router';
import { InvalidRouteRedirect } from '../src/pages/errors/route-recovery';
import i18n from '../src/config/i18n';
import { useUiStore } from '../src/stores/ui.store';

const PAGES = [
  { path: 'products', label: 'Products page' },
  { path: 'references', label: 'References page' },
  { path: 'builder', label: 'Builder page' },
] as const;

const setStatus = (onboardingStatus: LocalWorkspace['onboardingStatus'], persistenceStatus: 'saved' | 'unavailable' = 'saved') =>
  useWorkspaceStore.setState((state) => ({ workspace: { ...state.workspace, onboardingStatus }, persistenceStatus }));

const renderApp = (entry: string) => render(<MemoryRouter initialEntries={[entry]}><Routes>
  <Route path="/" element={<span>Public homepage</span>} />
  <Route path="/app" element={<MemberLayout />}>
    <Route index element={<span>Home page</span>} />
    <Route path="onboarding" element={<LegacyOnboardingRedirect />} />
    {PAGES.map((page) => <Route key={page.path} path={page.path} element={<span>{page.label}</span>} />)}
    <Route path="*" element={<InvalidRouteRedirect />} />
  </Route>
  <Route path="*" element={<InvalidRouteRedirect />} />
</Routes></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  setStatus('pending');
  useUiStore.setState({ locale: 'ms' });
  void i18n.changeLanguage('ms');
});

describe('onboarding dialog over member routes', () => {
  it.each(PAGES)('opens over a directly visited /app/$path without redirecting', ({ path, label }) => {
    renderApp(`/app/${path}`);
    expect(screen.getByRole('dialog', { name: 'Kenali bisnes boss.' })).toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(document.body.style.pointerEvents).toBe('none');
    expect(screen.queryByRole('navigation')).toBeNull();
    cleanup();
  });

  it('closes on Langkau, persists skipped and keeps the route', async () => {
    renderApp('/app/references');
    fireEvent.click(screen.getByRole('button', { name: 'Langkau' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('References page')).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toContain('"onboardingStatus":"skipped"');
    cleanup();
  });

  it('closes on Simpan and persists the business details', async () => {
    renderApp('/app/products');
    fireEvent.change(screen.getByLabelText('Nama Bisnes'), { target: { value: 'Gerai Kak Siti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Makanan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useWorkspaceStore.getState().workspace).toMatchObject({ onboardingStatus: 'completed', businessName: 'Gerai Kak Siti', businessType: 'food' });
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toContain('Gerai Kak Siti');
    cleanup();
  });

  it.each(['completed', 'skipped'] as const)('stays closed for %s workspaces', (status) => {
    setStatus(status);
    renderApp('/app/builder');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Builder page')).toBeInTheDocument();
    cleanup();
  });

  it('lets the merchant continue with a truthful warning when storage fails', async () => {
    const warning = vi.spyOn(toast, 'warning');
    setStatus('pending', 'unavailable');
    renderApp('/app/products');
    fireEvent.click(screen.getByRole('button', { name: 'Langkau' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(warning).toHaveBeenCalledWith(i18n.t('common:localWorkspace.storageError'));
    expect(localStorage.getItem(STORAGE_KEYS.workspace)).toBeNull();
    warning.mockRestore();
    cleanup();
  });

  it.each([['en', "Let's know your business.", 'Skip'], ['zh', '让我们了解您的生意。', '跳过']] as const)('renders in %s', async (locale, title, skip) => {
    useUiStore.setState({ locale });
    await i18n.changeLanguage(locale);
    renderApp('/app');
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: skip })).toBeInTheDocument();
    cleanup();
  });
});

describe('local member entry', () => {
  it.each([
    ['/app/onboarding?redirect=%2Fapp%2Freferences', 'References page'],
    ['/app/onboarding?redirect=https%3A%2F%2Fexample.com', 'Public homepage'],
    ['/app/onboarding?redirect=%2Fapp%2Fonboarding', 'Public homepage'],
    ['/app/onboarding', 'Home page'],
  ])('maps the legacy URL %s to a safe member page without looping', (entry, label) => {
    renderApp(entry);
    expect(screen.getByText(label)).toBeInTheDocument();
    if (label === 'Public homepage') expect(screen.queryByRole('dialog')).toBeNull();
    else expect(screen.getByRole('dialog')).toBeInTheDocument();
    cleanup();
  });

  it('keeps an internal return destination and rejects external redirects', () => {
    expect(safeMemberRedirect('/app/builder?type=P01')).toBe('/app/builder?type=P01');
    expect(safeMemberRedirect('https://example.com')).toBe('/app');
    expect(safeMemberRedirect('//example.com')).toBe('/app');
    expect(validateMemberDestination('/app/references?filter=food')).toBe('/app/references?filter=food');
    expect(validateMemberDestination('/app/random-page')).toBeNull();
    expect(validateMemberDestination('/app/onboarding')).toBeNull();
    expect(validateMemberDestination('%2Fapp%2Fproducts')).toBeNull();
    expect(validateMemberDestination('/app/products?bad=%ZZ')).toBeNull();
  });

  it.each(['/random-page', '/app/random-page', '/app/products/unknown-route', '/app/saved/unknown-route'])('replaces unknown route %s with the public homepage', async (entry) => {
    setStatus('completed');
    renderApp(entry);
    await waitFor(() => expect(screen.getByText('Public homepage')).toBeInTheDocument());
    cleanup();
  });

  it('redirects legacy login to the requested local route', () => {
    render(<MemoryRouter initialEntries={['/login?redirect=%2Fapp%2Fpromotions']}><Routes>
      <Route path="/login" element={<LegacyLoginRedirect />} />
      <Route path="/app/promotions" element={<span>Local promotions</span>} />
    </Routes></MemoryRouter>);
    expect(screen.getByText('Local promotions')).toBeInTheDocument();
    cleanup();
  });
});
