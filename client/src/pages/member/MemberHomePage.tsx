import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { m as motion } from 'motion/react';
import {
  TrendingUp, PackageOpen, Users, Wallet, ArrowRight, Plus, X, HelpCircle,
  type LucideIcon,
} from 'lucide-react';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { useProducts, useProductSummary } from '@/features/products/hooks/useProducts';
import { useSavedPromotions } from '@/features/saved-promotions/saved-promotions.repository';
import { formatMoney } from '@/utils/money';
import { useUiStore } from '@/stores/ui.store';
import { PageHeader, SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { IconContainer } from '@/components/ui/icon-container';
import { Carousel } from '@/components/layout/carousel';
import { EmptyState, InlineAlert } from '@/components/feedback';
import {
  IllustrationPriceTag, IllustrationSparkle, IllustrationCoins,
} from '@/components/illustrations';
import { PatternConcentricCircles, PatternStars } from '@/components/illustrations/patterns';
import { slideUp } from '@/config/motion';

const HELP_DISMISSED_KEY = 'jual-lah-help-dismissed';

/** Sales objectives: goal ids validated by the recommendation route. */
const SALES_OBJECTIVES: Array<{
  goalId: string;
  titleKey: string;
  descKey: string;
  icon: LucideIcon;
  variant: 'cream-light' | 'coral';
}> = [
  { goalId: 'increase_sales_volume', titleKey: 'sellMore', descKey: 'sellMoreDesc', icon: TrendingUp, variant: 'cream-light' },
  { goalId: 'clear_inventory', titleKey: 'clearStock', descKey: 'clearStockDesc', icon: PackageOpen, variant: 'coral' },
  { goalId: 'attract_new_customers', titleKey: 'attract', descKey: 'attractDesc', icon: Users, variant: 'coral' },
  { goalId: 'increase_profit', titleKey: 'moreProfit', descKey: 'moreProfitDesc', icon: Wallet, variant: 'cream-light' },
];

/** Validated goal identifiers accepted on /app/recommendations. */
const VALID_GOALS = new Set(SALES_OBJECTIVES.map((o) => o.goalId));

/**
 * Member homepage: practical-first dashboard. All metrics come from real
 * local records; unreadable storage is shown as an error, never a fake zero.
 */
export default function MemberHomePage(): JSX.Element {
  const { t } = useTranslation('common');
  const user = useWorkspaceStore((state) => state.workspace);
  const locale = useUiStore((state) => state.locale);
  const productSummary = useProductSummary();
  const saved = useSavedPromotions();
  const navigate = useNavigate();
  const [helpDismissed, setHelpDismissed] = useState(() => {
    try { return localStorage.getItem(HELP_DISMISSED_KEY) === 'true'; } catch { return false; }
  });

  const firstName = useMemo(() => {
    const name = user?.displayName?.trim();
    if (!name) return t('onboarding.bossFallback');
    return name.split(/\s+/)[0] ?? name;
  }, [user?.displayName, t]);

  const dismissHelp = () => {
    try { localStorage.setItem(HELP_DISMISSED_KEY, 'true'); } catch { /* preference remains in memory */ }
    setHelpDismissed(true);
  };

  // Canonical library preview: first 6 dataset entries (replaces temporary concepts).
  const [libraryPromotions, setLibraryPromotions] = useState<Array<{ id: string; slug: string; name: { ms: string; en: string; zh: string }; description: { ms: string; en: string; zh: string } }>>([]);

  useEffect(() => {
    let cancelled = false;
    fetchPromotionLibrary()
      .then((result) => {
        if (!cancelled) setLibraryPromotions(result.promotions.slice(0, 6));
      })
      .catch(() => {
        // Preview stays empty on failure; the full library page handles errors.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex w-full min-w-0 flex-col gap-6 pb-4 pt-2 md:pt-0">
      <PageHeader
        title={t('member.home.greeting', { name: firstName })}
        description={
          user?.businessName
            ? t('member.home.headingWithBusiness', { business: user.businessName })
            : t('member.home.heading')
        }
      />

      {/* Hero + summary cards */}
      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <motion.section
          variants={slideUp}
          initial="hidden"
          animate="visible"
          className="relative min-h-[220px] min-w-0 overflow-hidden rounded-[var(--radius-hero)] bg-brand-primary text-brand-black md:min-h-[240px] xl:min-h-[280px]"
        >
          <PatternConcentricCircles className="opacity-70" color="rgba(19,19,19,0.12)" />
          <PatternStars className="opacity-40" color="rgba(247,242,237,0.5)" />
          <div className="relative z-10 flex min-w-0 flex-col gap-4 p-6 sm:p-8 xl:flex-row xl:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <span className="text-caption font-bold uppercase tracking-widest opacity-70">
                {t('member.home.heroEyebrow')}
              </span>
              <h2 className="text-section-heading">{t('member.home.heroTitle')}</h2>
              <p className="text-small-text opacity-80">{t('member.home.heroDesc')}</p>
              <div className="mt-1">
                <Button asChild variant="primary" size="lg">
                  <Link to="/app/builder">
                    {t('member.home.heroCta')}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
            <div className="relative mx-auto hidden h-40 w-40 shrink-0 xl:block">
              <IllustrationPriceTag className="h-32 w-32" aria-hidden />
              <IllustrationSparkle className="absolute -right-2 -top-2 h-12 w-12" aria-hidden />
              <IllustrationCoins className="absolute -bottom-2 -left-3 h-14 w-14" aria-hidden />
            </div>
          </div>
        </motion.section>

        {/* Summary cards — truthful module status */}
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card variant="cream-light" className="w-full justify-between gap-3" padding="md">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="min-w-0 break-words text-small-heading">{t('member.summary.products')}</span>
              <IconContainer variant="cream" size="sm"><Plus aria-hidden /></IconContainer>
            </div>
            {productSummary.status === 'loading' && <p className="text-financial text-brand-cream" aria-label={t('common.loading')}>···</p>}
            {productSummary.status === 'error' && <p className="text-small-text font-semibold text-feedback-error" role="status">{t('products.summary.unavailable')}</p>}
            {productSummary.status === 'ready' && <p className="text-financial tabular-nums" data-financial>{productSummary.summary?.totalActive}</p>}
            <Button asChild variant="outline" size="sm" className="self-start">
              <Link to="/app/products">{t('member.summary.viewProducts')}</Link>
            </Button>
          </Card>

          <Card variant="navy" className="w-full justify-between gap-3" padding="md">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="min-w-0 break-words text-small-heading">{t('member.summary.saved')}</span>
              <IconContainer variant="black" size="sm"><IllustrationSparkle className="h-4 w-4" /></IconContainer>
            </div>
            {saved.status === 'error'
              ? <p className="text-small-text font-semibold text-brand-secondary" role="status">{t(`saved.errors.${saved.code}`)}</p>
              : <p className="text-financial tabular-nums" data-testid="saved-count">{saved.items.filter((item) => item.status !== 'archived').length}</p>}
            <Button asChild variant="navy" size="sm" className="self-start">
              <Link to="/app/saved">{t('member.summary.viewSaved')}</Link>
            </Button>
          </Card>
        </div>
      </div>

      {/* Sales objectives */}
      <section className="flex min-w-0 flex-col gap-3">
        <SectionHeader title={t('member.objectives.title')} as="h2" />
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4">
          {SALES_OBJECTIVES.map((objective) => {
            const Icon = objective.icon;
            return (
              <Card
                key={objective.goalId}
                variant={objective.variant}
                interactive
                padding="md"
                onClick={() =>
                  navigate(`/app/recommendations?goal=${encodeURIComponent(objective.goalId)}`)
                }
                aria-label={t(`member.objectives.${objective.titleKey}`)}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <IconContainer variant={objective.variant === 'coral' ? 'cream' : 'orange'} size="md">
                    <Icon aria-hidden />
                  </IconContainer>
                  <div className="flex min-w-0 flex-col">
                    <span className="break-words text-small-heading">
                      {t(`member.objectives.${objective.titleKey}`)}
                    </span>
                    <span className="break-words text-caption opacity-75">
                      {t(`member.objectives.${objective.descKey}`)}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
        {/* Rule-based ideas are available; AI assistance remains a future step. */}
        <InlineAlert kind="info" message={t('member.objectives.pendingNote')} />
      </section>

      {/* Promotion ideas preview */}
      <section className="flex min-w-0 flex-col gap-3">
        <SectionHeader
          title={t('member.ideasPreview.title')}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/promotions">
                {t('member.ideasPreview.viewAll')}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          }
        />
        <Carousel label={t('member.ideasPreview.title')}>
          {libraryPromotions.map((promotion, index) => (
            <Link
              key={promotion.id}
              to={`/app/promotions/${promotion.slug}`}
              className={`flex h-full flex-col gap-2 rounded-[var(--radius-card)] p-4 transition-shadow hover:shadow-[var(--shadow-level-1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                index % 3 === 0
                  ? 'bg-brand-primary text-brand-black'
                  : index % 3 === 1
                    ? 'bg-brand-navy text-brand-cream'
                    : 'bg-card text-brand-black'
              }`}
            >
              <IllustrationSparkle className="h-12 w-12" aria-hidden />
              <h3 className="text-card-heading">{promotion.name[locale]}</h3>
              <p className="text-caption opacity-80">{promotion.description[locale]}</p>
            </Link>
          ))}
        </Carousel>
        <p className="text-caption text-muted-foreground">{t('member.ideasPreview.libraryNoteFull')}</p>
      </section>

      {/* Product preview — real recent products or a truthful empty state */}
      <section className="flex flex-col gap-3">
        <SectionHeader title={t('member.productsPreview.title')} as="h2" />
        <ProductPreview />
      </section>

      {/* Saved promotions preview — pending state */}
      <section className="flex flex-col gap-3">
        <SectionHeader title={t('member.savedPreview.title')} as="h2" />
        <SavedPreview />
      </section>

      {/* Dismissible help card */}
      {!helpDismissed && (
        <Card variant="cream" padding="md" className="relative gap-3">
          <button
            type="button"
            onClick={dismissHelp}
            aria-label={t('member.help.dismiss')}
            className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-[var(--radius-pill)] text-muted-foreground hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
          <div className="flex items-center gap-2.5">
            <IconContainer variant="navy" size="md">
              <HelpCircle aria-hidden />
            </IconContainer>
            <h2 className="text-small-heading">{t('member.help.title')}</h2>
          </div>
          <p className="text-small-text text-muted-foreground">{t('member.help.description')}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="primary" size="sm">
              <Link to="/app/products">{t('member.help.addProducts')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/app/promotions">{t('member.help.viewIdeas')}</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/#demo">{t('member.help.backToDemo')}</Link>
            </Button>
          </div>
        </Card>
      )}

      <span className="sr-only" aria-hidden>{`locale:${locale}`}</span>
    </div>
  );
}

/** Recent real local products, or the existing empty state. */
function ProductPreview(): JSX.Element {
  const { t } = useTranslation('common');
  const { items, status } = useProducts({ status: 'active', sort: 'newest', page: 1, limit: 4 });
  if (status === 'loading') return <p className="text-small-text text-muted-foreground">{t('common.loading')}</p>;
  if (status === 'error') return <p role="status" className="text-small-text text-feedback-error">{t('products.summary.unavailable')}</p>;
  if (items.length === 0) return <EmptyState title={t('member.productsPreview.emptyTitle')} description={t('member.productsPreview.emptyDesc')} action={<Button asChild variant="brand" size="lg"><Link to="/app/products"><Plus aria-hidden />{t('member.productsPreview.addProduct')}</Link></Button>} />;
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {items.map((product) => <Link key={product.id} to="/app/products" className="flex min-h-[76px] flex-col justify-center rounded-[var(--radius-card-sm)] bg-card p-3 text-left transition-colors hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="truncate text-small-text font-bold">{product.name}</span>
      <span className="text-caption tabular-nums text-muted-foreground" data-financial>{formatMoney(product.sellingPriceSen)}</span>
    </Link>)}
  </div>;
}

export { VALID_GOALS };

/** Most recently updated non-archived saved promotions, or a truthful empty state. */
function SavedPreview(): JSX.Element {
  const { t } = useTranslation('common');
  const saved = useSavedPromotions();
  if (saved.status === 'error') return <p role="status" className="text-small-text text-feedback-error">{t(`saved.errors.${saved.code}`)}</p>;
  const recent = saved.items.filter((item) => item.status !== 'archived').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  if (!recent.length) return <Card variant="cream-light" padding="md"><p className="text-small-text text-muted-foreground" role="status">{t('member.savedPreview.emptyDesc')}</p></Card>;
  return <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
    {recent.map((item) => <Link key={item.id} to={`/app/poster?promotionId=${item.id}`} className="flex min-w-0 flex-col gap-1 rounded-[var(--radius-card-sm)] bg-card p-3 transition-colors hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="truncate text-small-text font-bold">{item.campaignName}</span>
      <span className="text-caption text-muted-foreground">{t(`saved.status.${item.status}`)} · {new Date(item.updatedAt).toLocaleDateString()}</span>
    </Link>)}
  </div>;
}
