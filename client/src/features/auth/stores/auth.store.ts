import { create } from 'zustand';
import type { AuthUser, AuthStatus } from '../types/auth.types';
import {
  fetchAuthStatus,
  fetchChallenge,
  submitGoogleCredential,
  refreshSessionRequest,
  fetchCurrentUser,
  logoutRequest,
  completeOnboarding,
  logoutAllRequest,
  registerAuthHandlers,
  ApiRequestError,
} from '@/services/api-client';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import { persistLocale } from '@/config/i18n';
import type { Locale } from '@jual-lah/shared';

export type AuthStatusState =
  | 'initializing'
  | 'authenticated'
  | 'unauthenticated'
  | 'unavailable';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  status: AuthStatusState;
  error: string | null;
  /** Session initialization guard (Strict Mode double-invocation). */
  initPromise: Promise<void> | null;
  /** Single-flight refresh promise. */
  refreshPromise: Promise<string> | null;

  initializeSession: () => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<'new' | 'returning'>;
  fetchCurrentUser: () => Promise<void>;
  logout: (options?: { navigate?: (path: string) => void }) => Promise<{ serverConfirmed: boolean }>;
  logoutAll: (options?: { navigate?: (path: string) => void }) => Promise<{ serverConfirmed: boolean }>;
  clearSession: () => void;
  /** Updates the user locally after profile mutations. */
  setUser: (user: AuthUser) => void;
  /** Persists onboarding status (completed/skipped) to the account. */
  completeOnboarding: (
    payload: { status: 'completed'; businessName?: string; businessType?: string } | { status: 'skipped' },
  ) => Promise<void>;
}

function clearUserCaches(): void {
  // Hook point for future per-user caches (products, promotions). None exist yet.
}

/**
 * Authentication store. Access token lives in memory only — never persisted.
 * A single initialization flow guards against Strict Mode duplicate requests.
 */
export const useAuthStore = create<AuthState>((set, get) => {
  const applyAuthenticated = (user: AuthUser, accessToken: string): void => {
    set({ user, accessToken, status: 'authenticated', error: null });
    // Adopt the account language only if the user has no explicit public preference change? Spec:
    // do not unexpectedly overwrite a returning user's saved account language; we adopt the
    // account preference as the app language after login.
    if (['ms', 'en', 'zh'].includes(user.preferredLanguage)) {
      const locale = user.preferredLanguage as Locale;
      useUiStore.getState().setLocale(locale);
      persistLocale(locale);
      void i18n.changeLanguage(locale);
    }
  };

  const performRefresh = async (): Promise<string> => {
    const existing = get().refreshPromise;
    if (existing) return existing;
    const promise = (async () => {
      try {
        const { user, accessToken } = await refreshSessionRequest();
        applyAuthenticated(user, accessToken);
        return accessToken;
      } finally {
        set({ refreshPromise: null });
      }
    })();
    set({ refreshPromise: promise });
    return promise;
  };

  registerAuthHandlers({
    refresh: performRefresh,
    onSessionInvalid: () => {
      clearUserCaches();
      set({ user: null, accessToken: null, status: 'unauthenticated', error: null });
    },
  });

  return {
    user: null,
    accessToken: null,
    status: 'initializing',
    error: null,
    initPromise: null,
    refreshPromise: null,

    initializeSession: async () => {
      if (get().initPromise) {
        await get().initPromise;
        return;
      }
      const promise = (async () => {
        set({ status: 'initializing', error: null });
        let authStatus: AuthStatus;
        try {
          authStatus = await fetchAuthStatus();
        } catch {
          set({ status: 'unavailable', error: 'NETWORK' });
          return;
        }
        if (!authStatus.authAvailable) {
          set({ status: 'unavailable', error: null });
          return;
        }
        try {
          await performRefresh();
          await get().fetchCurrentUser();
        } catch {
          set({ user: null, accessToken: null, status: 'unauthenticated' });
        }
      })();
      set({ initPromise: promise });
      try {
        await promise;
      } finally {
        set({ initPromise: null });
      }
    },

    signInWithGoogle: async (credential: string) => {
      try {
        const { nonce } = await fetchChallenge();
        const language = useUiStore.getState().locale;
        const { user, accessToken, isNewUser } = await submitGoogleCredential({
          credential,
          nonce,
          language,
        });
        applyAuthenticated(user, accessToken);
        return isNewUser ? 'new' : 'returning';
      } catch (error) {
        const code =
          error instanceof ApiRequestError && error.code ? error.code : 'NETWORK';
        set({ user: null, accessToken: null, status: 'unauthenticated', error: code });
        throw error;
      }
    },

    fetchCurrentUser: async () => {
      const token = get().accessToken;
      if (!token) return;
      const { user } = await fetchCurrentUser(token);
      set({ user, status: 'authenticated' });
    },

    logout: async (options) => {
      let serverConfirmed = false;
      try {
        const res = await logoutRequest();
        serverConfirmed = res.revoked;
      } catch {
        serverConfirmed = false;
      }
      clearUserCaches();
      set({ user: null, accessToken: null, status: 'unauthenticated', error: null });
      options?.navigate?.('/login');
      return { serverConfirmed };
    },

    logoutAll: async (options) => {
      let serverConfirmed = false;
      const token = get().accessToken;
      try {
        if (token) {
          const res = await logoutAllRequest(token);
          serverConfirmed = true;
          void res;
        }
      } catch {
        serverConfirmed = false;
      }
      clearUserCaches();
      set({ user: null, accessToken: null, status: 'unauthenticated', error: null });
      options?.navigate?.('/login');
      return { serverConfirmed };
    },

    clearSession: () => {
      clearUserCaches();
      set({ user: null, accessToken: null, status: 'unauthenticated', error: null });
    },

    setUser: (user) => set({ user }),

    completeOnboarding: async (payload) => {
      const token = get().accessToken;
      if (!token) throw new Error('UNAUTHORIZED');
      const { user } = await completeOnboarding(token, payload);
      set({ user });
    },
  };
});
