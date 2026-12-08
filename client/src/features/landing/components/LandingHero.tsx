import { useTranslation } from 'react-i18next';
import { AuthAwareLink } from '@/features/auth/components/AuthAwareLink';
import { m as motion } from 'motion/react';
import { slideUp, fadeIn, cardHover } from '@/config/motion';
import { Button } from '@/components/ui/button';
import { CurrencyDisplay, SavingsDisplay } from '@/components/financial';
import { PatternConcentricCircles, PatternStars } from '@/components/illustrations/patterns';
import { IllustrationSparkle } from '@/components/illustrations';
import { HERO_SAMPLE } from '../constants/landing.constants';

/**
 * Landing hero: editorial left column with CTAs, original layered product
 * composition on an orange panel on the right. Sample figures are labelled
 * as examples (see disclaimer chip) — never presented as merchant earnings.
 */
export function LandingHero(): JSX.Element {
  const { t } = useTranslation('common');

  return (
    <section className="relative overflow-hidden pt-10 pb-14 sm:pt-14 lg:pt-16 lg:pb-20">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[55fr_45fr] lg:gap-8">
        {/* Left: editorial copy */}
        <motion.div
          variants={slideUp}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-5"
        >
          <span className="text-caption font-bold uppercase tracking-widest text-accent">
            {t('landing.hero.eyebrow')}
          </span>
          <h1 className="text-hero">
            <span className="block">{t('landing.hero.titleLine1')}</span>
            <span className="block">{t('landing.hero.titleLine2')}</span>
            <span className="block text-accent">Jual Lah!</span>
          </h1>
          <p className="max-w-xl text-body-large text-muted-foreground">
            {t('landing.hero.description')}
          </p>
          <motion.div
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
            initial="hidden"
            animate="visible"
            className="flex flex-wrap items-center gap-3"
          >
            <motion.span variants={fadeIn}>
              <Button asChild variant="primary" size="lg">
                <AuthAwareLink>{t('landing.hero.primaryCta')}</AuthAwareLink>
              </Button>
            </motion.span>
            <motion.span variants={fadeIn}>
              <Button asChild variant="outline" size="lg">
                <a href="#how-it-works">{t('landing.hero.secondaryCta')}</a>
              </Button>
            </motion.span>
          </motion.div>
          <p className="text-small-text font-medium text-muted-foreground">
            {t('landing.hero.supportLine')}
          </p>
        </motion.div>

        {/* Right: layered product composition on orange panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15, ease: 'easeOut' }}
          className="relative"
        >
          <div className="relative aspect-square max-w-[520px] overflow-hidden rounded-[var(--radius-hero)] bg-brand-primary sm:aspect-[5/4] lg:ml-auto lg:w-full">
            <PatternConcentricCircles className="text-brand-secondary/40" color="rgba(19,19,19,0.12)" />
            <PatternStars className="opacity-60" color="rgba(247,242,237,0.5)" />

            <motion.div
              whileHover={cardHover}
              className="absolute left-6 top-8 z-10 w-[240px] rounded-[var(--radius-card)] bg-brand-navy p-4 text-brand-cream shadow-[var(--shadow-level-1)] sm:left-8 sm:top-10"
            >
              <div className="flex items-center gap-2">
                <IllustrationSparkle className="h-5 w-5" aria-hidden />
                <span className="text-caption font-bold uppercase tracking-wider opacity-80">
                  {t('landing.hero.promoCardLabel')}
                </span>
              </div>
              <p className="mt-1.5 text-card-heading">{t('landing.hero.comboName')}</p>
              <p className="text-small-text opacity-75">{t('landing.hero.comboItems')}</p>
            </motion.div>

            <motion.div
              whileHover={cardHover}
              className="absolute bottom-14 right-5 z-10 w-[220px] rounded-[var(--radius-card)] bg-brand-cream-light p-4 text-brand-black shadow-[var(--shadow-level-1)] sm:bottom-16 sm:right-8"
            >
              <span className="text-caption font-bold uppercase tracking-wider text-muted-foreground">
                {t('landing.hero.profitLabel')}
              </span>
              <CurrencyDisplay amountSen={HERO_SAMPLE.profitSen} size="lg" className="mt-1 block" />
              <p className="mt-1 text-small-text text-muted-foreground">
                {t('landing.hero.marginLabel')} 49.2%
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.5 }}
              className="absolute bottom-6 left-6 z-10 sm:bottom-8 sm:left-8"
            >
              <SavingsDisplay amountSen={HERO_SAMPLE.savingsSen} />
            </motion.div>

            <span className="absolute right-4 top-3 z-10 rounded-[var(--radius-badge)] bg-brand-black/20 px-2 py-0.5 text-caption font-semibold text-brand-black">
              {t('landing.hero.exampleLabel')}
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
