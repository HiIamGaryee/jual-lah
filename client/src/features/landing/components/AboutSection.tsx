import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { IllustrationStackedCards } from '@/components/illustrations';
import { PatternDots } from '@/components/illustrations/patterns';
import { Eyebrow } from '@/components/cards';

/** About Us editorial section leading to /about (full pitch deck is Step 14). */
export function AboutSection(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <div className="relative overflow-hidden rounded-[var(--radius-hero)] bg-brand-black p-6 text-brand-cream sm:p-10 lg:p-14">
        <PatternDots className="opacity-25" color="rgba(228,216,207,0.2)" />
        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-4">
            <Eyebrow className="text-brand-secondary">{t('landing.about.eyebrow')}</Eyebrow>
            <h2 className="text-page-heading">
              <span className="block">{t('landing.about.titleLine1')}</span>
              <span className="block">{t('landing.about.titleLine2')}</span>
            </h2>
            <p className="max-w-xl text-body-large text-brand-cream/85">
              {t('landing.about.description')}
            </p>
            <p className="text-small-text text-brand-cream/60">{t('landing.about.context')}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Button asChild variant="brand" size="lg">
                <Link to="/about">{t('landing.about.cta')}</Link>
              </Button>
            </div>
          </div>
          <div className="flex justify-center lg:justify-end">
            <IllustrationStackedCards className="h-48 w-48 lg:h-56 lg:w-56" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}
