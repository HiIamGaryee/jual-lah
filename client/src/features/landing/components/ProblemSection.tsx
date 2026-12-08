import { useTranslation } from 'react-i18next';
import { m as motion } from 'motion/react';
import { staggerChildren, slideUp } from '@/config/motion';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { IllustrationPriceTag, IllustrationCalculator, IllustrationSalesChart } from '@/components/illustrations';
import { PROBLEMS } from '../constants/landing.constants';

const PROBLEM_ILLUSTRATIONS = {
  tags: IllustrationPriceTag,
  calculator: IllustrationCalculator,
  growth: IllustrationSalesChart,
} as const;

/** Problem section: three compact cards with original illustrations. */
export function ProblemSection(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="py-14 lg:py-20">
      <SectionHeader
        eyebrow={t('landing.problem.eyebrow')}
        title={t('landing.problem.title')}
      />
      <p className="mt-3 max-w-2xl text-body-large text-muted-foreground">
        {t('landing.problem.description')}
      </p>

      <motion.div
        variants={staggerChildren}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: '-80px' }}
        className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {PROBLEMS.map((problem) => {
          const Illustration = PROBLEM_ILLUSTRATIONS[problem.illustration];
          return (
            <motion.div key={problem.number} variants={slideUp}>
              <Card variant="cream-light" className="h-full gap-4" padding="lg">
                <div className="flex items-start justify-between">
                  <Illustration className="h-20 w-20" aria-hidden />
                  <span className="text-caption font-extrabold tabular-nums text-muted-foreground">
                    {problem.number}
                  </span>
                </div>
                <h3 className="text-small-heading">{t(`landing.problem.${problem.titleKey}`)}</h3>
                <p className="text-small-text text-muted-foreground">
                  {t(`landing.problem.${problem.descKey}`)}
                </p>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>
    </section>
  );
}
