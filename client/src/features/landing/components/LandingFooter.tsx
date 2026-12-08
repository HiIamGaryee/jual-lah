import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '@/components/common/language-switcher';

const PRODUCT_LINKS = [
  { labelKey: 'features', to: '/#features' },
  { labelKey: 'howItWorks', to: '/#how-it-works' },
  { labelKey: 'promotionIdeas', to: '/#promotion-ideas' },
  { labelKey: 'tryDemo', to: '/#demo' },
] as const;

const ABOUT_LINKS = [
  { labelKey: 'aboutUs', to: '/about' },
] as const;

const LEGAL_LINKS = [
  { labelKey: 'privacy', to: '/privacy' },
  { labelKey: 'terms', to: '/terms' },
] as const;

/** Black footer with cream typography and four columns (stacked on mobile). */
export function LandingFooter(): JSX.Element {
  const { t } = useTranslation('common');
  const year = new Date().getFullYear();

  return (
    <footer className="bg-brand-black text-brand-cream">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 xs:px-5 lg:grid-cols-4 md:px-6 lg:px-8">
        <div className="flex flex-col gap-3">
          <p className="text-lg font-extrabold tracking-tight">jual lah!</p>
          <p className="text-small-text font-semibold text-brand-secondary">
            {t('landing.footer.tagline')}
          </p>
          <p className="max-w-xs text-small-text text-brand-cream/70">
            {t('landing.footer.description')}
          </p>
        </div>

        <nav aria-label={t('landing.footer.productColumn')} className="flex flex-col gap-2.5">
          <span className="text-caption font-bold uppercase tracking-wider text-brand-cream/50">
            {t('landing.footer.productColumn')}
          </span>
          {PRODUCT_LINKS.map((link) => (
            <Link
              key={link.labelKey}
              to={link.to}
              className="min-h-11 w-fit py-2.5 text-small-text font-medium text-brand-cream/85 hover:text-brand-secondary"
            >
              {t(`landing.nav.${link.labelKey}`)}
            </Link>
          ))}
        </nav>

        <nav aria-label={t('landing.footer.aboutColumn')} className="flex flex-col gap-2.5">
          <span className="text-caption font-bold uppercase tracking-wider text-brand-cream/50">
            {t('landing.footer.aboutColumn')}
          </span>
          {ABOUT_LINKS.map((link) => (
            <Link
              key={link.labelKey}
              to={link.to}
              className="min-h-11 w-fit py-2.5 text-small-text font-medium text-brand-cream/85 hover:text-brand-secondary"
            >
              {t(`landing.nav.${link.labelKey}`)}
            </Link>
          ))}
          <span className="py-2.5 text-small-text text-brand-cream/70">
            {t('landing.footer.projectContext')}
          </span>
        </nav>

        <nav aria-label={t('landing.footer.legalColumn')} className="flex flex-col gap-2.5">
          <span className="text-caption font-bold uppercase tracking-wider text-brand-cream/50">
            {t('landing.footer.legalColumn')}
          </span>
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.labelKey}
              to={link.to}
              className="min-h-11 w-fit py-2.5 text-small-text font-medium text-brand-cream/85 hover:text-brand-secondary"
            >
              {t(`landing.footer.${link.labelKey}`)}
            </Link>
          ))}
          <div className="pt-2">
            <LanguageSwitcher className="h-11 w-auto min-w-[130px] rounded-[var(--radius-pill)] border-white/20 bg-white/10 text-brand-cream" />
          </div>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-2 px-4 py-5 text-caption text-brand-cream/60 sm:flex-row sm:items-center xs:px-5 md:px-6 lg:px-8">
          <p>© {year} Jual Lah! — {t('landing.footer.madeFor')}</p>
          <p className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden focusable="false">
              <path
                d="M12 2 Q13.5 10.5 22 12 Q13.5 13.5 12 22 Q10.5 13.5 2 12 Q10.5 10.5 12 2 Z"
                fill="#EC6541"
              />
            </svg>
            {t('landing.footer.bottomNote')}
          </p>
        </div>
      </div>
    </footer>
  );
}
