import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../src/components/navigation/ProtectedRoute';
import { useWorkspaceStore } from '../src/stores/workspace.store';
import { safeMemberRedirect } from '../src/features/auth/utils/safe-redirect';
import { LegacyLoginRedirect } from '../src/router';

beforeEach(() => {
  localStorage.clear();
  useWorkspaceStore.setState((state) => ({ workspace: { ...state.workspace, onboardingStatus: 'pending' }, persistenceStatus: 'saved' }));
});

describe('local member entry', () => {
  it('opens onboarding on direct /app access without authentication', () => {
    render(<MemoryRouter initialEntries={['/app']}><Routes>
      <Route path="/app" element={<ProtectedRoute />} />
      <Route path="/app/onboarding" element={<span>Local onboarding</span>} />
    </Routes></MemoryRouter>);
    expect(screen.getByText('Local onboarding')).toBeInTheDocument();
    cleanup();
  });

  it('keeps an internal return destination and rejects external redirects', () => {
    expect(safeMemberRedirect('/app/builder?type=P01')).toBe('/app/builder?type=P01');
    expect(safeMemberRedirect('https://example.com')).toBe('/app');
    expect(safeMemberRedirect('//example.com')).toBe('/app');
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
