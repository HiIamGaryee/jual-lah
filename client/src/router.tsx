import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useSearchParams } from 'react-router-dom';
import { PublicLayout } from '@/layouts/public-layout';
import { ProtectedRoute } from '@/components/navigation/ProtectedRoute';
import LandingPage from '@/pages/public/landing-page';
import { PrivacyPage, TermsPage } from '@/pages/public/legal-pages';
import { NotFoundPage } from '@/pages/errors/not-found-page';
import { MemberPlaceholderPage } from '@/pages/member/member-placeholder-page';
import { APP_ROUTES } from '@/config/app';
import { safeMemberRedirect } from '@/features/auth/utils/safe-redirect';

// Heavier pages are lazy-loaded; the setup screen stays eager as the first paint.
const AboutPage = lazy(() =>
  import('@/pages/public/about-page').then((m) => ({ default: m.AboutPage })),
);
const OnboardingPage = lazy(() => import('@/pages/member/OnboardingPage'));
const PromotionsPage = lazy(() => import('@/features/promotions/components/PromotionsPage'));
const PromotionDetailPage = lazy(() => import('@/features/promotions/components/PromotionDetailPage'));
const MemberHomePage = lazy(() => import('@/pages/member/MemberHomePage'));
const ProductsPage = lazy(() => import('@/features/products/components/ProductsPage'));
const SettingsPage = lazy(() => import('@/pages/member/SettingsPage'));
const BuilderPage = lazy(() => import('@/features/builder/components/BuilderPage'));
const ProfitSimulatorPage = lazy(() => import('@/features/profit/components/ProfitSimulatorPage'));
const ProfitCheckPage = lazy(() => import('@/features/profit/components/ProfitCheckPage'));
const ComparePage = lazy(() => import('@/features/profit/components/ComparePage'));
const ReferencesPage = lazy(() => import('@/features/knowledge/components/ReferencesPage'));
const RecommendationsPage = lazy(() => import('@/features/recommendations/components/RecommendationsPage'));

export function LegacyLoginRedirect(): JSX.Element {
  const [params] = useSearchParams();
  return <Navigate to={safeMemberRedirect(params.get('redirect'))} replace />;
}

function LazyFallback(): JSX.Element {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm opacity-60" role="status">
      Loading…
    </div>
  );
}

/**
 * Development-only design system showcase. Tree-shaken out of production:
 * the route and its chunk only exist when building in development mode.
 */
const DesignSystemShowcase = import.meta.env.DEV
  ? lazy(() => import('@/pages/dev/design-system-showcase').then((m) => ({ default: m.DesignSystemShowcase })))
  : null;

/**
 * Public routes and the local member workspace. Legacy login redirects to
 * local entry while its source files remain available for migration reference.
 */
export function AppRouter(): JSX.Element {
  const router = createBrowserRouter([
    {
      path: APP_ROUTES.landing,
      element: <PublicLayout />,
      children: [
        { index: true, element: <LandingPage /> },
        { path: 'about', element: <AboutPage /> },
        { path: 'privacy', element: <PrivacyPage /> },
        { path: 'terms', element: <TermsPage /> },
      ],
    },
    {
      path: APP_ROUTES.login,
      element: <LegacyLoginRedirect />,
    },
    {
      path: '/app',
      element: <ProtectedRoute />,
      children: [
        { index: true, element: <MemberHomePage /> },
        { path: 'onboarding', element: <OnboardingPage /> },
        { path: 'settings', element: <SettingsPage /> },
        { path: 'products', element: <ProductsPage /> },
        { path: 'promotions', element: <PromotionsPage /> },
        { path: 'promotions/:slug', element: <PromotionDetailPage /> },
        { path: 'builder', element: <BuilderPage /> },
        { path: 'profit', element: <ProfitSimulatorPage /> },
        { path: 'profit-check', element: <ProfitCheckPage /> },
        { path: 'compare', element: <ComparePage /> },
        { path: 'references', element: <ReferencesPage /> },
        { path: 'recommendations', element: <RecommendationsPage /> },
        // Reserved member routes share the placeholder foundation page.
        ...(
          [
            'poster',
            'saved',
          ] as const
        ).map((segment) => ({
          path: segment,
          element: <MemberPlaceholderPage />,
        })),
      ],
    },
    // Dev-only showcase route; absent from production builds entirely.
    ...(DesignSystemShowcase
      ? [{ path: '/dev/design-system', element: <DesignSystemShowcase /> }]
      : []),
    { path: '*', element: <NotFoundPage /> },
  ]);

  return (
    <Suspense fallback={<LazyFallback />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
