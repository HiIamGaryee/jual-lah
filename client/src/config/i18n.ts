import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@jual-lah/shared';
import ms from '../locales/ms/common.json';
import en from '../locales/en/common.json';
import zh from '../locales/zh/common.json';
import { STORAGE_KEYS } from '@/services/storage.service';

export const LOCALE_STORAGE_KEY = 'jual-lah-locale';

const resources = {
  ms: { common: ms },
  en: { common: en },
  zh: { common: zh },
} as const;

const localeCodes = SUPPORTED_LOCALES.map((locale) => locale.code);

/** Reads the persisted language preference; falls back to Bahasa Melayu. */
export function resolveInitialLocale(): string {
  try {
    const workspaceRaw = window.localStorage.getItem(STORAGE_KEYS.workspace);
    if (workspaceRaw) {
      const workspace = JSON.parse(workspaceRaw) as { schemaVersion?: number; data?: { preferredLanguage?: string } };
      const preferred = workspace.schemaVersion === 1 ? workspace.data?.preferredLanguage : undefined;
      if (preferred && localeCodes.includes(preferred as never)) return preferred;
    }
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored && localeCodes.includes(stored as never)) {
      return stored;
    }
  } catch {
    // localStorage unavailable (private mode, SSR) — fall through to default.
  }
  return DEFAULT_LOCALE;
}

/** Persists the selected language locally. */
export function persistLocale(locale: string): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Non-fatal: selection simply will not persist across reloads.
  }
}

// Keep <html lang> in sync with the selected locale.
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

// Guard against re-initialisation in tests that import this module repeatedly.
if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources,
    lng: resolveInitialLocale(),
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: localeCodes as unknown as string[],
    defaultNS: 'common',
    ns: ['common'],
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
