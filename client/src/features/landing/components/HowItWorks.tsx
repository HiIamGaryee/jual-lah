import { useTranslation } from 'react-i18next';
import { AuthAwareLink } from '@/features/auth/components/AuthAwareLink';
import { m as motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CurrencyDisplay, SavingsDisplay } from '@/components/financial';
import { HOW_IT_WORKS } from '../constants/landing.constants';

/* Step visuals: small original compositions built from HTML + SVG. */

function ProductCardVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="cream-light" padding="sm" className="gap-2">
      <p className="text-small-heading">{t('landing.demo.products.nasiLemak')}</p>
      <div className="flex justify-between text-caption">
        <span className="text-muted-foreground">{t('landing.stepVisual.cost')}</span>
        <span className="font-bold tabular-nums" data-financial>RM 2.50</span>
      </div>
      <div className="flex justify-between text-caption">
        <span className="text-muted-foreground">{t('landing.stepVisual.price')}</span>
        <span className="font-bold tabular-nums" data-financial>RM 5.00</span>
      </div>
    </Card>
  );
}

function DropdownVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="cream-light" padding="sm" className="gap-1.5">
      {['combo', 'addon', 'bulk'].map((key) => (
        <div
          key={key}
          className="flex min-h-9 items-center justify-between rounded-[var(--radius-badge)] px-3 py-1.5 text-small-text font-semibold text-brand-black odd:bg-brand-cream"
        >
          {t(`landing.promotions.${key}`)}
          <ChevronDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
        </div>
      ))}
    </Card>
  );
}

function SummaryVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="navy" padding="sm" className="gap-2">
      <span className="text-caption font-bold uppercase tracking-wider opacity-70">
        {t('landing.stepVisual.contribution')}
      </span>
      <CurrencyDisplay amountSen={320} size="md" />
      <SavingsDisplay amountSen={100} />
    </Card>
  );
}

const STEP_VISUALS = {
  product: ProductCardVisual,
  dropdown: DropdownVisual,
  summary: SummaryVisual,
} as const;

/** How it works: three numbered steps with illustrations and one CTA. */
export function HowItWorks(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section id="how-it-works" className="scroll-mt-24 py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.how.eyebrow')} title={t('landing.how.titleLine1')} />
      <h2 className="sr-only">{t('landing.how.titleLine2')}</h2>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {HOW_IT_WORKS.map((step, index) => {
          const Visual = STEP_VISUALS[step.visual];
          return (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.3, delay: index * 0.08 }}
              className="relative flex flex-col gap-4"
            >
              <span
                aria-hidden
                className="text-display leading-none text-brand-secondary"
              >
                {step.number}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-card-heading">{t(`landing.how.${step.titleKey}`)}</h3>
                <p className="text-small-text text-muted-foreground">
                  {t(`landing.how.${step.descKey}`)}
                </p>
              </div>
              <div className="max-w-[240px]">
                <Visual />
              </div>
              {index < HOW_IT_WORKS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute right-[-14px] top-16 hidden h-px w-7 bg-border md:block"
                />
              )}
            </motion.div>
          );
        })}
      </div>

      <div className="mt-10">
        <Button asChild variant="brand" size="lg">
          <AuthAwareLink>{t('landing.how.cta')}</AuthAwareLink>
        </Button>
      </div>
    </section>
  );
}
