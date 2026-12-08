import { useTranslation } from 'react-i18next';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import { SUPPORTED_LOCALES } from '@jual-lah/shared';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useEffect } from 'react';

/**
 * Language switcher wired to the existing i18next configuration and the
 * Zustand UI store. Changing the value updates real translated labels.
 */
export function LanguageSwitcher({ className }: { className?: string }): JSX.Element {
  const { t } = useTranslation('common');
  const locale = useUiStore((state) => state.locale);
  const setLocale = useUiStore((state) => state.setLocale);

  useEffect(() => {
    if (i18n.language !== locale) {
      void i18n.changeLanguage(locale);
    }
  }, [locale]);

  return (
    <Select value={locale} onValueChange={(value) => {
      const next = value as typeof locale;
      setLocale(next);
      useWorkspaceStore.getState().update({ preferredLanguage: next });
    }}>
      <SelectTrigger
        aria-label={t('common.language')}
        className={className ?? 'h-11 w-auto min-w-[130px] rounded-[var(--radius-pill)]'}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SUPPORTED_LOCALES.map((item) => (
          <SelectItem key={item.code} value={item.code}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
