import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { GoogleSignIn } from '@/features/auth/components/GoogleSignIn';
import { LoginBrandPanel } from '@/features/auth/components/LoginBrandPanel';
import { AuthLoadingState, AuthErrorState, LoginFooterLinks } from '@/features/auth/components/AuthStates';
import { safeMemberRedirect } from '@/features/auth/utils/safe-redirect';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { Store } from 'lucide-react';
import { toast } from 'sonner';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';

/**
 * Finished Google Login page (split-screen, per design system).
 *
 * States: initializing SDK → ready → verifying credential → redirect; plus
 * truthful unavailable / error states. A received Google credential is never
 * treated as login before backend verification succeeds.
 */
export default function LoginPage(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { status, error, initializeSession, signInWithGoogle } = useAuth();
  const [verifying, setVerifying] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'initializing') {
      void initializeSession();
    }
  }, [status, initializeSession]);

  // Authenticated visitors opening /login go to their intended member route.
  useEffect(() => {
    if (status === 'authenticated') {
      const redirect = safeMemberRedirect(searchParams.get('redirect'));
      navigate(redirect, { replace: true });
    }
  }, [status, navigate, searchParams]);

  const handleCredential = async (credential: string) => {
    setVerifying(true);
    setSubmitError(null);
    try {
      const result = await signInWithGoogle(credential);
      const redirect = safeMemberRedirect(searchParams.get('redirect'));
      toast.success(t(result === 'new' ? 'auth.welcomeNew' : 'auth.welcomeBack'));
      // First-time users land on onboarding, preserving their intended destination.
      const needsOnboarding = !useAuthStore.getState().user?.onboardingCompleted;
      navigate(
        needsOnboarding
          ? `/app/onboarding?redirect=${encodeURIComponent(redirect)}`
          : redirect,
        { replace: true },
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'NETWORK');
      setNonce(null); // challenge consumed — refresh it on retry
    } finally {
      setVerifying(false);
    }
  };

  const handleUnavailableRetry = () => {
    setSubmitError(null);
    void initializeSession();
  };

  const showUnavailable = status === 'unavailable' && !verifying;
  const showLoading = status === 'initializing' || verifying;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 py-8 lg:py-12">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-lg font-extrabold tracking-tight text-brand-black">
          jual lah!
        </Link>
        <LanguageSwitcher />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[55fr_45fr]">
        <LoginBrandPanel />

        <Card variant="cream-light" padding="lg" className="items-center justify-center py-8">
          <CardContent className="mx-auto w-full max-w-[400px] items-center gap-5">
            <span className="flex size-14 items-center justify-center rounded-[var(--radius-icon-container)] bg-brand-primary">
              <Store className="size-7 text-brand-black" aria-hidden />
            </span>
            <div className="text-center">
              <h1 className="text-page-heading">{t('auth.heading')}</h1>
              <p className="mt-2 text-body text-muted-foreground">{t('auth.description')}</p>
            </div>

            {showUnavailable ? (
              <AuthErrorState code={error ?? 'AUTH_UNCONFIGURED'} onRetry={handleUnavailableRetry} />
            ) : showLoading ? (
              <AuthLoadingState label={verifying ? t('auth.verifying') : t('auth.loadingSdk')} />
            ) : (
              <>
                <GoogleSignIn
                  clientId={GOOGLE_CLIENT_ID}
                  nonce={nonce}
                  onCredential={(credential) => void handleCredential(credential)}
                  onError={(code) => setSubmitError(code)}
                  disabled={verifying}
                />
                {submitError && <AuthErrorState code={submitError} />}
                {!GOOGLE_CLIENT_ID && status !== 'unavailable' && (
                  <p role="status" className="text-center text-caption text-muted-foreground">
                    {t('auth.notConfiguredHint')}
                  </p>
                )}
              </>
            )}

            <Button asChild variant="outline" size="md" className="w-full">
              <Link to="/">{t('auth.backHome')}</Link>
            </Button>

            <LoginFooterLinks />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
