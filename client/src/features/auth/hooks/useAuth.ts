import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '@/stores/ui.store';

/**
 * Re-exports the auth store as a hook with derived helpers, keeping auth
 * handling centralized instead of duplicated in pages.
 */
export function useAuth() {
  const store = useAuthStore();
  const locale = useUiStore((state) => state.locale);
  return {
    ...store,
    locale,
    isAuthenticated: store.status === 'authenticated',
    isInitializing: store.status === 'initializing',
    isUnavailable: store.status === 'unavailable',
  };
}
