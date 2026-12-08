import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Loader2, WifiOff, ShieldAlert, AlertCircle } from 'lucide-react';
import type { AuthErrorCode } from '../types/auth.types';

/** Localized, machine-code-driven auth error descriptions. */
const AUTH_ERROR_KEYS: Partial<Record<string, string>> = {
  AUTH_UNCONFIGURED: 'authUnavailable',
  DATABASE_UNAVAILABLE: 'dbUnavailable',
  INVALID_GOOGLE_CREDENTIAL: 'invalidCredential',
  INVALID_LOGIN_CHALLENGE: 'invalidCredential',
  INVALID_SESSION: 'sessionExpired',
  SESSION_EXPIRED: 'sessionExpired',
  SESSION_REUSE_DETECTED: 'sessionExpired',
  ACCOUNT_DISABLED: 'accountDisabled',
  RATE_LIMITED: 'rateLimited',
  UNTRUSTED_ORIGIN: 'generic',
  VALIDATION_ERROR: 'generic',
  AUTH_INTERNAL_ERROR: 'generic',
  NETWORK: 'network',
  BACKEND_UNREACHABLE: 'network',
  GIS_LOAD_FAILED: 'network',
  GIS_RENDER_FAILED: 'generic',
  POPUP_CLOSED: 'popupClosed',
};

export function authErrorMessage(code: string | null): string {
  return code && AUTH_ERROR_KEYS[code as AuthErrorCode] ? AUTH_ERROR_KEYS[code as AuthErrorCode]! : 'generic';
}

export function AuthLoadingState({ label }: { label?: string }): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
      <Loader2 aria-hidden className="size-8 animate-spin text-accent" />
      <p className="text-body font-medium text-muted-foreground">{label ?? t('auth.verifying')}</p>
    </div>
  );
}

export function AuthErrorState({
  code,
  onRetry,
}: {
  code: string | null;
  onRetry?: () => void;
}): JSX.Element {
  const { t } = useTranslation('common');
  const key = authErrorMessage(code);
  const Icon =
    key === 'authUnavailable' || key === 'dbUnavailable'
      ? ShieldAlert
      : key === 'network'
        ? WifiOff
        : AlertCircle;

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] bg-feedback-error-surface p-5 text-center"
    >
      <Icon className="size-8 text-feedback-error" aria-hidden />
      <p className="text-small-heading text-feedback-error">{t(`auth.${key}`)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-[var(--radius-pill)] bg-brand-black px-5 text-small-text font-semibold text-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

/** Terms/privacy + back-home footer row for the login panel. */
export function LoginFooterLinks(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div className="flex flex-col items-center gap-2 text-caption text-muted-foreground">
      <p>
        {t('auth.agreePrefix')}{' '}
        <Link to="/terms" className="font-semibold underline underline-offset-2 hover:text-foreground">
          {t('landing.footer.terms')}
        </Link>{' '}
        ·{' '}
        <Link to="/privacy" className="font-semibold underline underline-offset-2 hover:text-foreground">
          {t('landing.footer.privacy')}
        </Link>
      </p>
      <Link
        to="/"
        className="flex min-h-11 items-center font-semibold text-foreground hover:text-accent"
      >
        {t('auth.backHome')}
      </Link>
    </div>
  );
}
