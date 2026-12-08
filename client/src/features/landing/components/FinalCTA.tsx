import { useTranslation } from 'react-i18next';
import { AuthAwareLink } from '@/features/auth/components/AuthAwareLink';
import { Button } from '@/components/ui/button';
import {
  IllustrationMarketStall,
  IllustrationCoins,
  IllustrationPriceTag,
  IllustrationShoppingBag,
  IllustrationSparkle,
} from '@/components/illustrations';
import { PatternStars } from '@/components/illustrations/patterns';

/** Final CTA: large orange editorial panel with illustrations kept clear of text. */
export function FinalCTA(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <div className="relative overflow-hidden rounded-[var(--radius-hero)] bg-brand-primary p-8 text-brand-black sm:p-12 lg:p-16">
        <PatternStars className="opacity-30" color="rgba(247,242,237,0.4)" />

        {/* Decorative illustrations anchored to edges, clear of text */}
        <IllustrationMarketStall className="absolute -left-6 bottom-0 hidden h-40 w-40 sm:block" aria-hidden />
        <IllustrationCoins className="absolute -right-4 top-2 hidden h-32 w-32 rotate-6 sm:block" aria-hidden />
        <IllustrationPriceTag className="absolute bottom-4 right-10 hidden h-24 w-24 lg:block" aria-hidden />
        <IllustrationShoppingBag className="absolute left-10 top-4 hidden h-20 w-20 -rotate-6 lg:block" aria-hidden />
        <IllustrationSparkle className="absolute left-1/3 top-2 h-12 w-12 opacity-60 sm:block" aria-hidden />

        <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-5 py-6 text-center">
          <h2 className="text-page-heading sm:text-display">
            <span className="block">{t('landing.finalCta.titleLine1')}</span>
            <span className="block">Jual Lah!</span>
          </h2>
          <p className="text-body-large text-brand-black/80">{t('landing.finalCta.description')}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button asChild variant="primary" size="lg">
              <AuthAwareLink>{t('landing.hero.primaryCta')}</AuthAwareLink>
            </Button>
            <Button asChild variant="outline" size="lg" className="border-brand-black bg-transparent text-brand-black hover:bg-brand-black/10">
              <a href="#demo">{t('landing.finalCta.secondaryCta')}</a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
