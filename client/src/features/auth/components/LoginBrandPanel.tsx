import { useTranslation } from 'react-i18next';
import { IllustrationSparkle } from '@/components/illustrations';
import { PatternConcentricCircles, PatternStars } from '@/components/illustrations/patterns';
import { CurrencyDisplay, SavingsDisplay } from '@/components/financial';
import { Eyebrow } from '@/components/cards';
import { HERO_SAMPLE } from '@/features/landing/constants/landing.constants';

/** Left orange brand panel for the split-screen login page. */
export function LoginBrandPanel(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <div className="relative hidden overflow-hidden rounded-[var(--radius-hero)] bg-brand-primary p-10 text-brand-black md:flex md:flex-col md:justify-between lg:p-12">
      <PatternConcentricCircles className="opacity-70" color="rgba(19,19,19,0.12)" />
      <PatternStars className="opacity-50" color="rgba(247,242,237,0.5)" />

      <div className="relative z-10 flex flex-col gap-4">
        <Eyebrow>{t('auth.brandEyebrow')}</Eyebrow>
        <h2 className="text-page-heading">
          <span className="block">{t('auth.brandTitleLine1')}</span>
          <span className="block">{t('auth.brandTitleLine2')}</span>
        </h2>
        <p className="text-body-large font-semibold">{t('app.tagline')}</p>
        <div className="mt-2 flex w-fit flex-col gap-3">
          <div className="w-[230px] rounded-[var(--radius-card)] bg-brand-navy p-4 text-brand-cream shadow-[var(--shadow-level-1)]">
            <p className="text-caption font-bold uppercase tracking-wider opacity-75">
              {t('landing.hero.promoCardLabel')}
            </p>
            <p className="mt-1 text-card-heading">{t('landing.hero.comboName')}</p>
            <p className="text-small-text opacity-70">{t('landing.hero.comboItems')}</p>
          </div>
          <div className="w-[200px] rounded-[var(--radius-card)] bg-brand-cream-light p-4 shadow-[var(--shadow-level-1)]">
            <p className="text-caption font-bold uppercase tracking-wider text-muted-foreground">
              {t('landing.hero.profitLabel')}
            </p>
            <CurrencyDisplay amountSen={HERO_SAMPLE.profitSen} size="md" className="mt-1 block" />
          </div>
          <SavingsDisplay amountSen={HERO_SAMPLE.savingsSen} className="w-fit" />
        </div>
        <p className="text-caption opacity-70">{t('landing.hero.exampleLabel')}</p>
      </div>

      <IllustrationSparkle className="absolute -bottom-6 -right-6 h-40 w-40 opacity-80" aria-hidden />
    </div>
  );
}
