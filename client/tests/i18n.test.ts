import { describe, it, expect } from 'vitest';
import { resolveInitialLocale, persistLocale, LOCALE_STORAGE_KEY } from '@/config/i18n';

describe('locale persistence', () => {
  it('defaults to Bahasa Melayu when nothing is stored', () => {
    expect(resolveInitialLocale()).toBe('ms');
  });

  it('returns a stored supported locale', () => {
    persistLocale('en');
    expect(resolveInitialLocale()).toBe('en');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
  });

  it('falls back to ms for an unsupported stored value', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');
    expect(resolveInitialLocale()).toBe('ms');
  });
});
