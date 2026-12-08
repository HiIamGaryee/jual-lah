import { useTranslation } from 'react-i18next';
import { m as motion } from 'motion/react';
import { Package, Workflow, Sparkles, Lightbulb, ShieldCheck } from 'lucide-react';
import { Eyebrow } from '@/components/cards';
import { PatternStars } from '@/components/illustrations/patterns';
import { AI_PIPELINE_STEPS } from '../constants/landing.constants';

const PIPELINE_ICONS = [Package, Workflow, Sparkles, Lightbulb, ShieldCheck] as const;

/**
 * AI intelligence section: navy full-width panel explaining the planned
 * approach with an original simplified pipeline illustration. Wording is
 * truthful: architecture is planned (Steps 10–12), not completed.
 */
export function IntelligenceSection(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <div className="relative overflow-hidden rounded-[var(--radius-hero)] bg-brand-navy p-6 text-brand-cream sm:p-10 lg:p-14">
        <PatternStars className="opacity-30" color="rgba(249,129,94,0.35)" />
        <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col gap-4">
            <Eyebrow className="text-brand-secondary">{t('landing.ai.eyebrow')}</Eyebrow>
            <h2 className="text-page-heading">
              <span className="block">{t('landing.ai.titleLine1')}</span>
              <span className="block">{t('landing.ai.titleLine2')}</span>
            </h2>
            <p className="text-body-large text-brand-cream/85">{t('landing.ai.description')}</p>
            <p className="text-small-text text-brand-cream/70">{t('landing.ai.supporting')}</p>
            <p className="text-caption font-semibold text-brand-secondary">
              {t('landing.ai.plannedNote')}
            </p>
          </div>

          {/* Simplified pipeline: layered cards with directional arrows */}
          <div className="flex flex-col gap-2.5" aria-label={t('landing.ai.pipelineLabel')}>
            {AI_PIPELINE_STEPS.map((stepKey, index) => {
              const Icon = PIPELINE_ICONS[index] ?? Package;
              return (
                <motion.div
                  key={stepKey}
                  initial={{ opacity: 0, x: 16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.28, delay: index * 0.08 }}
                  className="flex items-center gap-3"
                >
                  <div
                    className={`flex min-h-12 flex-1 items-center gap-3 rounded-[var(--radius-card-sm)] px-4 py-2.5 text-small-text font-semibold ${
                      index === 2
                        ? 'bg-brand-primary text-brand-black'
                        : 'bg-white/10 text-brand-cream'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0 opacity-90" aria-hidden />
                    {t(`landing.ai.pipeline.${stepKey}`)}
                  </div>
                  {index < AI_PIPELINE_STEPS.length - 1 && (
                    <span aria-hidden className="text-brand-secondary">
                      →
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
