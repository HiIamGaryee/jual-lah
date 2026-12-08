import { Navigate, useLocation } from 'react-router-dom';
import { MemberLayout } from '@/layouts/member-layout';
import { useWorkspaceStore } from '@/stores/workspace.store';

/** Local workspace entry; preserves the requested member destination. */
export function ProtectedRoute(): JSX.Element {
  const location = useLocation();
  const status = useWorkspaceStore((state) => state.workspace.onboardingStatus);
  if (status === 'pending' && location.pathname !== '/app/onboarding') {
    const destination = `${location.pathname}${location.search}`;
    return <Navigate to={`/app/onboarding?redirect=${encodeURIComponent(destination)}`} replace />;
  }
  return <MemberLayout />;
}
