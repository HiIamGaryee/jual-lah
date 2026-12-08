import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '@/stores/ui.store';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            nonce?: string;
            auto_select?: boolean;
            ux_mode?: string;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, string | number | boolean>,
          ) => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let scriptLoadPromise: Promise<void> | null = null;

/** Loads the GIS script once; resolves when window.google is available. */
function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) return scriptLoadPromise;
  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('GIS_LOAD_FAILED'));
    };
    document.head.appendChild(script);
  });
  return scriptLoadPromise;
}

export type GoogleSignInPhase = 'loading' | 'ready' | 'verifying' | 'error';

interface GoogleSignInProps {
  clientId: string;
  nonce: string | null;
  onCredential: (credential: string) => void;
  onError: (code: 'GIS_LOAD_FAILED' | 'GIS_RENDER_FAILED' | 'POPUP_CLOSED') => void;
  disabled?: boolean;
}

/**
 * Official "Sign in with Google" rendered button (GIS JavaScript flow).
 * The received credential is passed upward — it is NOT treated as login
 * until the backend verifies it and creates a session.
 */
export function GoogleSignIn({ clientId, nonce, onCredential, onError, disabled }: GoogleSignInProps): JSX.Element {
  const { t, i18n } = useTranslation('common');
  const containerRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<GoogleSignInPhase>('loading');
  const status = useAuthStore((state) => state.status);
  const locale = useUiStore((state) => state.locale);
  const credentialRef = useRef(onCredential);
  const errorRef = useRef(onError);
  credentialRef.current = onCredential;
  errorRef.current = onError;

  useEffect(() => {
    if (disabled || status === 'unavailable') return;
    let cancelled = false;
    setPhase('loading');

    loadGsiScript()
      .then(() => {
        if (cancelled || !window.google || !containerRef.current) return;
        try {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: (response) => {
              if (response.credential) {
                credentialRef.current(response.credential);
              }
            },
            // Server-issued single-use nonce bound to this login attempt.
            ...(nonce ? { nonce } : {}),
          });
          window.google.accounts.id.renderButton(containerRef.current, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            shape: 'pill',
            text: 'signin_with',
            logo_alignment: 'left',
            locale: locale === 'ms' ? 'ms' : locale === 'zh' ? 'zh-CN' : 'en',
          });
          setPhase('ready');
        } catch {
          setPhase('error');
          errorRef.current('GIS_RENDER_FAILED');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhase('error');
          errorRef.current('GIS_LOAD_FAILED');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, nonce, disabled, status, locale, i18n.language]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />
      {phase === 'loading' && (
        <div
          role="status"
          aria-label={t('auth.loadingSdk')}
          className="flex h-11 w-full items-center justify-center rounded-[var(--radius-pill)] border border-border bg-white text-small-text text-muted-foreground"
        >
          {t('auth.loadingSdk')}
        </div>
      )}
      {phase === 'error' && (
        <p role="alert" className="text-small-text font-medium text-feedback-error">
          {t('auth.sdkError')}
        </p>
      )}
    </div>
  );
}

/** Disables Google auto account selection (used after logout). */
export function disableGoogleAutoSelect(): void {
  try {
    window.google?.accounts.id.disableAutoSelect();
  } catch {
    // GIS not loaded — nothing to disable.
  }
}

export { loadGsiScript };
