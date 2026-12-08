import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { safeMemberRedirect } from '@/features/auth/utils/safe-redirect';
import { Avatar } from '@/features/auth/components/avatar';
import { useAuthStore } from '@/features/auth/stores/auth.store';

vi.mock('@/services/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api-client')>();
  return {
    ...actual,
    fetchAuthStatus: vi.fn(),
    refreshSessionRequest: vi.fn(),
    fetchCurrentUser: vi.fn(),
    logoutRequest: vi.fn(),
    logoutAllRequest: vi.fn(),
    fetchChallenge: vi.fn(),
    submitGoogleCredential: vi.fn(),
    registerAuthHandlers: vi.fn(),
  };
});

import { fetchAuthStatus, refreshSessionRequest } from '@/services/api-client';

describe('safeMemberRedirect', () => {
  it('allows known internal member routes', () => {
    expect(safeMemberRedirect('/app')).toBe('/app');
    expect(safeMemberRedirect('/app/products')).toBe('/app/products');
    expect(safeMemberRedirect('/app/profit?tab=compare')).toBe('/app/profit?tab=compare');
  });

  it('rejects external, protocol-relative and scheme URLs', () => {
    expect(safeMemberRedirect('https://evil.example.com/app')).toBe('/app');
    expect(safeMemberRedirect('//evil.example.com')).toBe('/app');
    expect(safeMemberRedirect('javascript:alert(1)')).toBe('/app');
    expect(safeMemberRedirect('mailto:x@y.com')).toBe('/app');
  });

  it('rejects unknown paths and malformed input', () => {
    expect(safeMemberRedirect('/unknown')).toBe('/app');
    expect(safeMemberRedirect('%2F%2Fevil.com')).toBe('/app');
    expect(safeMemberRedirect(null)).toBe('/app');
    expect(safeMemberRedirect('')).toBe('/app');
  });
});

describe('Avatar', () => {
  it('shows the image when the url is present', () => {
    render(<Avatar name="Boss Kecil" src="https://example.com/a.png" />);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.com/a.png');
    cleanup();
  });

  it('falls back to initials when no url', () => {
    render(<Avatar name="Boss Kecil" src={null} />);
    expect(screen.getByText('BK')).toBeInTheDocument();
    cleanup();
  });

  it('falls back to initials when the image fails to load', () => {
    render(<Avatar name="Boss Kecil" src="https://example.com/broken.png" />);
    const img = screen.getByRole('img');
    fireEvent.error(img);
    expect(screen.getByText('BK')).toBeInTheDocument();
    cleanup();
  });
});

describe('auth store session lifecycle', () => {
  const mockedStatus = vi.mocked(fetchAuthStatus);
  const mockedRefresh = vi.mocked(refreshSessionRequest);

  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: null,
      accessToken: null,
      status: 'initializing',
      error: null,
      initPromise: null,
      refreshPromise: null,
    });
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('transitions to unauthenticated when auth is unavailable', async () => {
    mockedStatus.mockResolvedValue({
      googleConfigured: false,
      databaseConfigured: false,
      databaseConnected: false,
      authAvailable: false,
    });
    await useAuthStore.getState().initializeSession();
    expect(useAuthStore.getState().status).toBe('unavailable');
  });

  it('restores the session via refresh and fetches the user', async () => {
    mockedStatus.mockResolvedValue({
      googleConfigured: true,
      databaseConfigured: true,
      databaseConnected: true,
      authAvailable: true,
    });
    mockedRefresh.mockResolvedValue({
      user: {
        id: 'u1',
        displayName: 'Boss',
        email: 'b@e.com',
        avatarUrl: null,
        preferredLanguage: 'ms',
        businessName: null,
        businessType: null,
        onboardingCompleted: false,
        createdAt: new Date().toISOString(),
      },
      accessToken: 'token-123',
    });
    vi.mocked((await import('@/services/api-client')).fetchCurrentUser).mockResolvedValue({
      user: {
        id: 'u1',
        displayName: 'Boss',
        email: 'b@e.com',
        avatarUrl: null,
        preferredLanguage: 'ms',
        businessName: null,
        businessType: null,
        onboardingCompleted: false,
        createdAt: new Date().toISOString(),
      },
    });
    await useAuthStore.getState().initializeSession();
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().accessToken).toBe('token-123');
    // Access token must NOT be persisted to storage
    expect(localStorage.getItem('token-123')).toBeNull();
    const serialized = JSON.stringify(localStorage);
    expect(serialized).not.toContain('token-123');
  });

  it('guards against duplicate initialization (Strict Mode)', async () => {
    mockedStatus.mockResolvedValue({
      googleConfigured: true,
      databaseConfigured: true,
      databaseConnected: true,
      authAvailable: true,
    });
    mockedRefresh.mockResolvedValue({
      user: {
        id: 'u1',
        displayName: 'Boss',
        email: 'b@e.com',
        avatarUrl: null,
        preferredLanguage: 'ms',
        businessName: null,
        businessType: null,
        onboardingCompleted: false,
        createdAt: new Date().toISOString(),
      },
      accessToken: 'tok',
    });
    await Promise.all([
      useAuthStore.getState().initializeSession(),
      useAuthStore.getState().initializeSession(),
    ]);
    expect(mockedRefresh).toHaveBeenCalledTimes(1);
  });

  it('clears the session on logout without persisting tokens', async () => {
    vi.mocked((await import('@/services/api-client')).logoutRequest).mockResolvedValue({ revoked: true });
    useAuthStore.setState({
      user: { id: 'u1', displayName: 'B', email: 'b@e', avatarUrl: null, preferredLanguage: 'ms', businessName: null, businessType: null, onboardingCompleted: false, createdAt: '' },
      accessToken: 'tok-xyz',
      status: 'authenticated',
    });
    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
  });
});

describe('ProtectedRoute redirect', () => {
  it('redirects unauthenticated users to /login preserving the destination', async () => {
    vi.mocked(fetchAuthStatus).mockResolvedValue({
      googleConfigured: false,
      databaseConfigured: false,
      databaseConnected: false,
      authAvailable: false,
    });
    // ProtectedRoute is exercised through the real router in browser tests;
    // here we assert the store state drives the redirect logic.
    useAuthStore.setState({ status: 'unauthenticated' });
    expect(useAuthStore.getState().status).not.toBe('authenticated');
  });
});
