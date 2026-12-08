import { useTranslation } from 'react-i18next';
import { AuthAwareLink } from '@/features/auth/components/AuthAwareLink';
import { m as motion } from 'motion/react';
import { ChevronDown, Plus, Sparkles } from 'lucide-react';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CurrencyDisplay, CostProfitBar, MarginIndicator } from '@/components/financial';
import { BentoGrid, BentoItem } from '@/components/layout/bento-grid';
import {
  IllustrationPriceTag,
  IllustrationPoster,
  IllustrationStackedCards,
  IllustrationGiftBox,
} from '@/components/illustrations';
import { PatternDots } from '@/components/illustrations/patterns';
import { FEATURES } from '../constants/landing.constants';

/** Small product chips used in the builder preview. */
const SAMPLE_CHIPS = ['Nasi Lemak', 'Teh Ais', 'Karipap'] as const;
const IDEA_CHIPS = ['Combo', 'Beli 1 Free 1', 'Add-on', 'Qty Deal', 'Free Gift'] as const;

/** Visual compositions per feature card (product illustrations, not UI screenshots). */
function BuilderVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div className="relative z-10 mt-2 flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-[var(--radius-input)] bg-brand-cream-light px-4 py-3 text-small-text font-semibold text-brand-black">
        <span className="flex items-center gap-2">
          <IllustrationGiftBox className="h-5 w-5" aria-hidden />
          {t('landing.features.comboName')}
        </span>
        <ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
      </div>
      <div className="flex flex-wrap gap-2">
        {SAMPLE_CHIPS.map((chip) => (
          <span
            key={chip}
            className="rounded-[var(--radius-pill)] bg-brand-black/15 px-3 py-1 text-caption font-bold text-brand-black"
          >
            {chip}
          </span>
        ))}
        <span className="flex items-center gap-1 rounded-[var(--radius-pill)] bg-brand-black px-3 py-1 text-caption font-bold text-brand-cream">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t('landing.features.addPromo')}
        </span>
      </div>
    </div>
  );
}

function ProfitVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div className="relative z-10 mt-2 flex flex-col gap-3">
      <CurrencyDisplay amountSen={320} size="lg" className="text-brand-cream" />
      <CostProfitBar costSen={330} profitSen={320} className="[&_span]:!text-brand-cream [&_span:last-child]:!text-brand-secondary" />
      <MarginIndicator percent={49.2} className="[&_span:first-child]:text-brand-cream" />
      <p className="text-caption opacity-70">{t('landing.features.exampleLabel')}</p>
    </div>
  );
}

function AiVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div className="relative z-10 mt-2 flex flex-col gap-2">
      {[t('landing.features.aiCard1'), t('landing.features.aiCard2'), t('landing.features.aiCard3')].map(
        (label, index) => (
          <div
            key={label}
            className="flex items-center gap-2.5 rounded-[var(--radius-card-sm)] bg-brand-cream-light px-3 py-2.5 text-small-text font-semibold text-brand-black"
            style={{ marginLeft: index * 14 }}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            {label}
          </div>
        ),
      )}
      <p className="mt-1 text-caption opacity-70">{t('landing.features.aiPlannedNote')}</p>
    </div>
  );
}

function IdeasVisual(): JSX.Element {
  return (
    <div className="relative z-10 mt-2 flex flex-wrap gap-2">
      {IDEA_CHIPS.map((chip) => (
        <span
          key={chip}
          className="rounded-[var(--radius-pill)] border border-border bg-card px-3 py-1.5 text-caption font-bold text-brand-black"
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

function ReferencesVisual(): JSX.Element {
  return (
    <div className="relative z-10 mt-2 flex gap-3">
      <IllustrationPoster className="h-20 w-16" aria-hidden />
      <IllustrationStackedCards className="h-20 w-20" aria-hidden />
    </div>
  );
}

function PosterVisual(): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <div className="relative z-10 mt-2 w-fit rounded-[var(--radius-card-sm)] bg-brand-cream-light p-3 text-brand-black shadow-[var(--shadow-level-1)]">
      <p className="text-caption font-extrabold uppercase text-accent">PROMO</p>
      <p className="text-small-heading leading-tight">{t('landing.features.comboName')}</p>
      <p className="mt-1 text-caption font-bold tabular-nums">RM 6.50</p>
    </div>
  );
}

const SPAN_MAP: Record<string, { tablet: 1 | 2; lg: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 12; mobile: 1 | 2 }> = {
  builder: { tablet: 2, lg: 7, mobile: 1 },
  profit: { tablet: 2, lg: 5, mobile: 1 },
  ai: { tablet: 1, lg: 4, mobile: 1 },
  ideas: { tablet: 1, lg: 4, mobile: 1 },
  references: { tablet: 1, lg: 4, mobile: 1 },
  poster: { tablet: 2, lg: 12, mobile: 1 },
} as const;

const VISUALS = {
  builder: BuilderVisual,
  profit: ProfitVisual,
  ai: AiVisual,
  ideas: IdeasVisual,
  references: ReferencesVisual,
  poster: PosterVisual,
} as const;

const SURFACES: Record<string, 'orange' | 'navy' | 'coral' | 'cream-light' | 'black'> = {
  builder: 'orange',
  profit: 'navy',
  ai: 'coral',
  ideas: 'cream-light',
  references: 'black',
  poster: 'cream-light',
} as const;

const HEADINGS: Record<string, string> = {
  builder: 'text-card-heading',
  profit: 'text-card-heading',
  ai: 'text-card-heading',
  ideas: 'text-card-heading',
  references: 'text-card-heading',
  poster: 'text-card-heading',
};

/** Feature bento grid: six asymmetric cards over alternating brand surfaces. */
export function FeatureBentoGrid(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section id="features" className="scroll-mt-24 py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.features.eyebrow')} title={t('landing.features.titleLine1')} />
      <h2 className="sr-only">{t('landing.features.titleLine2')}</h2>
      <p className="mt-3 max-w-2xl text-body-large text-muted-foreground">
        {t('landing.features.description')}
      </p>

      <BentoGrid className="mt-8">
        {FEATURES.map((feature) => {
          const Visual = VISUALS[feature.visual];
          const span = SPAN_MAP[feature.id] ?? { tablet: 1, lg: 4, mobile: 1 };
          const surface = SURFACES[feature.id];
          return (
            <BentoItem
              key={feature.id}
              colSpan={span.lg}
              tabletSpan={span.tablet}
              mobileSpan={span.mobile}
            >
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="h-full"
              >
                <Card
                  variant={surface}
                  padding="lg"
                  className={`relative h-full overflow-hidden ${feature.id === 'builder' ? 'rounded-[var(--radius-hero)]' : ''}`}
                >
                  {feature.id === 'builder' && (
                    <>
                      <PatternDots className="opacity-50" color="rgba(19,19,19,0.10)" />
                      <IllustrationPriceTag className="absolute -right-4 -top-4 h-28 w-28 opacity-80" />
                    </>
                  )}
                  <div className="relative z-10 flex flex-col gap-2">
                    <span className="text-caption font-bold uppercase tracking-wider opacity-70">
                      {feature.id === 'ai' ? t('landing.features.aiEyebrow') : `0${FEATURES.indexOf(feature) + 1}`}
                    </span>
                    <h3 className={HEADINGS[feature.id]}>{t(`landing.features.${feature.titleKey}`)}</h3>
                    <p className="max-w-md text-small-text opacity-80">
                      {t(`landing.features.${feature.descKey}`)}
                    </p>
                  </div>
                  <Visual />
                  {feature.id === 'builder' && (
                    <div className="relative z-10 mt-4">
                      <Button asChild variant="primary" size="sm">
                        <AuthAwareLink>{t('landing.features.builderCta')}</AuthAwareLink>
                      </Button>
                    </div>
                  )}
                </Card>
              </motion.div>
            </BentoItem>
          );
        })}
      </BentoGrid>
    </section>
  );
}
