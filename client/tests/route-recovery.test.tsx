import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { toast } from 'sonner';
import { InvalidRouteRedirect } from '../src/pages/errors/route-recovery';
import { GlobalErrorBoundary } from '../src/pages/errors/global-error-boundary';
import i18n from '../src/config/i18n';

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('ms');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('global route recovery', () => {
  it('replaces an invalid URL, emits one notification and preserves merchant storage', async () => {
    const notification = vi.spyOn(toast, 'custom');
    localStorage.setItem('jual-lah:products:v1', 'merchant-record');
    const router = createMemoryRouter([
      { path: '/', element: <span>Homepage</span> },
      { path: '*', element: <InvalidRouteRedirect /> },
    ], { initialEntries: ['/invalid-url'] });

    render(<RouterProvider router={router} />);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.getByText('Homepage')).toBeInTheDocument();
    expect(notification).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('jual-lah:products:v1')).toBe('merchant-record');
  });

  it('shows a branded recovery screen for a rendering error and returns home', async () => {
    const silent = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Broken = (): JSX.Element => { throw new Error('Synthetic rendering failure'); };
    const router = createMemoryRouter([
      { path: '/', element: <span>Homepage</span> },
      { path: '/broken', element: <Broken />, errorElement: <GlobalErrorBoundary /> },
    ], { initialEntries: ['/broken'] });

    render(<RouterProvider router={router} />);
    expect(screen.getByText('Sesuatu telah berlaku.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke Utama' }));
    await waitFor(() => expect(screen.getByText('Homepage')).toBeInTheDocument());
    silent.mockRestore();
  });
});
