import { create } from 'zustand';
import { DEFAULT_LOCALE, type Locale } from '@jual-lah/shared';
import { persistLocale, resolveInitialLocale } from '@/config/i18n';

interface UiState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Desktop sidebar compact mode (persisted locally; never auth state). */
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

/** Reads the stored locale synchronously for the initial store value. */
function initialLocale(): Locale {
  const value = resolveInitialLocale();
  return value === 'ms' || value === 'en' || value === 'zh' ? value : DEFAULT_LOCALE;
}

/**
 * Global UI state: selected application language. Persisted to localStorage;
 * changing it also updates i18next through the language selector component.
 */
export const useUiStore = create<UiState>((set) => ({
  locale: initialLocale(),
  setLocale: (locale) => {
    persistLocale(locale);
    set({ locale });
  },
  sidebarCollapsed: false,
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
}));
