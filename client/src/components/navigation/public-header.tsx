import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthAwareLink } from '@/features/auth/components/AuthAwareLink';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Menu, X } from 'lucide-react';
import { LanguageSwitcher } from '@/components/common/language-switcher';
import { Button } from '@/components/ui/button';
import { LANDING_NAV } from '@/features/landing/constants/landing.constants';

/**
 * Public site header: anchor navigation for landing sections, /about page
 * link, language switcher and primary CTA. Smooth-scrolls to anchors with
 * sticky-header offset; the mobile drawer closes after navigation.
 */
export function PublicHeader(): JSX.Element {
  const { t } = useTranslation('common');
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Handle /#anchor arrivals from other routes.
  useEffect(() => {
    if (location.pathname !== '/') return;
    const hash = location.hash.slice(1);
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) {
      // Offset for the 72px sticky header.
      const top = el.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, [location]);

  const goToAnchor = (anchor: string) => {
    setMenuOpen(false);
    const [path, hash] = anchor.split('#');
    if (location.pathname !== path) {
      navigate(anchor);
      return;
    }
    const el = hash ? document.getElementById(hash) : null;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top, behavior: 'smooth' });
    } else {
      navigate(anchor);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-brand-cream/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-4 px-4 xs:px-5 md:px-8 lg:px-12">
        <Link to="/" className="text-lg font-extrabold tracking-tight text-brand-black">
          jual lah!
        </Link>

        <nav aria-label={t('common.language')} className="hidden items-center gap-1 lg:flex">
          {LANDING_NAV.map((item) => (
            <button
              key={item.labelKey}
              type="button"
              onClick={() => goToAnchor(item.anchor)}
              className="rounded-[var(--radius-pill)] px-4 py-2 text-small-text font-semibold text-brand-black transition-colors hover:bg-card"
            >
              {t(`landing.nav.${item.labelKey}`)}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher className="h-11 w-auto min-w-[110px] rounded-[var(--radius-pill)]" />
          <Button asChild variant="primary" className="hidden sm:inline-flex">
            <AuthAwareLink>{t('landing.nav.startCta')}</AuthAwareLink>
          </Button>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="public-mobile-menu"
            aria-label={menuOpen ? t('common.closeMenu') : t('common.openMenu')}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex size-11 items-center justify-center rounded-[var(--radius-pill)] text-brand-black hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
          >
            {menuOpen ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="public-mobile-menu" className="border-t border-border bg-brand-cream px-4 pb-4 pt-2 sm:hidden">
          <nav aria-label={t('common.language')} className="flex flex-col gap-1">
            {LANDING_NAV.map((item) => (
              <button
                key={item.labelKey}
                type="button"
                onClick={() => goToAnchor(item.anchor)}
                className="flex min-h-11 items-center rounded-[var(--radius-card-sm)] px-3 text-left text-small-text font-semibold text-brand-black hover:bg-card"
              >
                {t(`landing.nav.${item.labelKey}`)}
              </button>
            ))}
            <Button asChild variant="brand" className="mt-2" fullWidth onClick={() => setMenuOpen(false)}>
              <AuthAwareLink>{t('landing.nav.startCta')}</AuthAwareLink>
            </Button>
          </nav>
        </div>
      )}
    </header>
  );
}
