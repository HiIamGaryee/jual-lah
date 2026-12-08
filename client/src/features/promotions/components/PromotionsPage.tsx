import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { m as motion } from 'motion/react';
import { Plus, X, SearchX, ArrowRight } from 'lucide-react';
import { usePromotionLibrary } from '../hooks/usePromotionLibrary';
import {
  DEFAULT_FILTERS, filterPromotions, validateGoalParam, featuredPromotion,
  type PromotionFilterState,
} from '../utils/promotion-filters';
import { PromotionIdeaCard } from './PromotionIdeaCard';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { PageHeader, SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/forms/fields';
import { ErrorState, CardSkeleton } from '@/components/feedback';
import {
  IllustrationPriceTag, IllustrationShoppingBag, IllustrationSparkle, IllustrationCoins,
} from '@/components/illustrations';
import { PatternStars } from '@/components/illustrations/patterns';
import {
  PROMOTION_CATEGORIES, SALES_GOAL_IDS, BUSINESS_CATEGORIES,
} from '@/features/promotions/constants.filters';
import { cn } from '@/lib/utils';
import type { PromotionCategoryId, SalesGoalId, BusinessCategoryId } from '@jual-lah/shared';

const GOAL_LABEL_KEYS: Record<SalesGoalId, string> = {
  increase_sales_volume: 'goalSellMore',
  increase_average_order_value: 'goalAov',
  attract_new_customers: 'goalAttract',
  clear_inventory: 'goalClearStock',
  increase_profit: 'goalProfit',
  encourage_repeat_purchase: 'goalRepeat',
};

/**
 * Promotion library — 30 canonical definitions with search, goal/category/
 * business filters, featured banner and honest loading/error states.
 */
export default function PromotionsPage(): JSX.Element {
  const { t } = useTranslation('common');
  const user = useWorkspaceStore((state) => state.workspace);
  const locale = useUiStore((state) => state.locale);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, status, retry } = usePromotionLibrary();

  // URL query params: validated goal + business preselection.
  const initialFilters = useMemo<PromotionFilterState>(
    () => ({
      ...DEFAULT_FILTERS,
      goal: validateGoalParam(searchParams.get('goal')),
    }),
    [searchParams],
  );
  const [filters, setFilters] = useState<PromotionFilterState>(initialFilters);

  // Keep filters in sync when the URL changes (dashboard navigation).
  useEffect(() => setFilters(initialFilters), [initialFilters]);

  const promotions = useMemo(() => data?.promotions ?? [], [data?.promotions]);
  const filtered = useMemo(() => filterPromotions(promotions, filters), [promotions, filters]);
  const featured = useMemo(
    () => featuredPromotion(promotions, user?.businessType ?? null),
    [promotions, user?.businessType],
  );

  const setGoal = (goal: SalesGoalId | null) => {
    setFilters((f) => ({ ...f, goal }));
    const next = new URLSearchParams(searchParams);
    if (goal) next.set('goal', goal);
    else next.delete('goal');
    setSearchParams(next, { replace: true });
  };

  const reset = () => {
    setFilters(DEFAULT_FILTERS);
    setSearchParams({}, { replace: true });
  };

  const isFiltering =
    filters.search.trim() !== '' || filters.goal !== null || filters.category !== null || filters.business !== null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={t('promotions.eyebrow')}
        title={t('promotions.title')}
        description={t('promotions.description')}
      />

      {/* Featured banner (deterministic metadata matching; no AI, no popularity claims) */}
      {status === 'ready' && featured && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="relative overflow-hidden rounded-[var(--radius-hero)] bg-brand-primary p-6 text-brand-black sm:p-8"
        >
          <PatternStars className="opacity-40" color="rgba(247,242,237,0.5)" />
          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex max-w-lg flex-col gap-2">
              <h2 className="text-section-heading">{t('promotions.featuredTitle')}</h2>
              <p className="text-small-text opacity-80">{t('promotions.featuredDesc')}</p>
              {user?.businessType && (
                <p className="text-caption font-semibold">
                  {t('promotions.featuredForBusiness', {
                    business: t(`categories.${user.businessType}`),
                    name: featured.name[locale],
                  })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <IllustrationPriceTag className="hidden h-24 w-24 md:block" aria-hidden />
              <IllustrationCoins className="hidden h-20 w-20 lg:block" aria-hidden />
              <Button asChild variant="primary" size="lg">
                <Link to={`/app/promotions/${featured.slug}`}>
                  {t('promotions.featuredCta')}
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
          <IllustrationShoppingBag className="absolute -bottom-4 -left-4 hidden h-24 w-24 opacity-80 md:block" aria-hidden />
          <IllustrationSparkle className="absolute right-4 top-3 h-10 w-10 opacity-70" aria-hidden />
        </motion.section>
      )}

      {/* Search */}
      <SearchField
        label={t('promotions.searchLabel')}
        value={filters.search}
        onValueChange={(search) => setFilters((f) => ({ ...f, search }))}
        placeholder={t('promotions.searchPlaceholder')}
      />

      {/* Sales objective filters */}
      <section className="flex flex-col gap-2">
        <SectionHeader title={t('promotions.goalFilterTitle')} as="h2" />
        <div role="group" aria-label={t('promotions.goalFilterTitle')} className="flex flex-wrap gap-2">
          <Chip label={t('promotions.goals.all')} active={filters.goal === null} onClick={() => setGoal(null)} />
          {SALES_GOAL_IDS.map((goal) => (
            <Chip
              key={goal}
              label={t(`promotions.goals.${GOAL_LABEL_KEYS[goal]}`)}
              active={filters.goal === goal}
              onClick={() => setGoal(filters.goal === goal ? null : goal)}
            />
          ))}
        </div>
      </section>

      {/* Category filters (horizontal scroll on mobile) */}
      <section className="flex flex-col gap-2">
        <SectionHeader title={t('promotions.categoryFilterTitle')} as="h2" />
        <div role="group" aria-label={t('promotions.categoryFilterTitle')} className="flex gap-2 overflow-x-auto pb-1">
          <Chip label={t('promotions.allCategories')} active={filters.category === null} onClick={() => setFilters((f) => ({ ...f, category: null }))} />
          {PROMOTION_CATEGORIES.map((cat) => (
            <Chip
              key={cat.id}
              label={t(`promotionCategories.${cat.labelKey}`)}
              active={filters.category === cat.id}
              onClick={() =>
                setFilters((f) => ({ ...f, category: f.category === cat.id ? null : (cat.id as PromotionCategoryId) }))
              }
            />
          ))}
        </div>
      </section>

      {/* Business category filter */}
      <section className="flex flex-col gap-2">
        <SectionHeader title={t('promotions.businessFilterTitle')} as="h2" />
        <div role="group" aria-label={t('promotions.businessFilterTitle')} className="flex flex-wrap gap-2">
          <Chip label={t('promotions.allBusinesses')} active={filters.business === null} onClick={() => setFilters((f) => ({ ...f, business: null }))} />
          {BUSINESS_CATEGORIES.map((biz) => (
            <Chip
              key={biz.id}
              label={t(`categories.${biz.labelKey}`)}
              active={filters.business === biz.id}
              onClick={() =>
                setFilters((f) => ({ ...f, business: f.business === biz.id ? null : (biz.id as BusinessCategoryId) }))
              }
            />
          ))}
        </div>
        {user?.businessType && filters.business === null && (
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, business: user.businessType as BusinessCategoryId }))}
            className="w-fit text-caption font-semibold text-accent underline underline-offset-2"
          >
            {t('promotions.useMyBusiness', { business: t(`categories.${user.businessType}`) })}
          </button>
        )}
      </section>

      {/* Content */}
      {status === 'loading' && (
        <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      )}

      {status === 'error' && (
        <ErrorState title={t('promotions.errors.loadFailed')} description={t('common.retryHint')} onRetry={retry} />
      )}

      {status === 'ready' && (
        <>
          <p className="text-small-text font-medium text-muted-foreground" aria-live="polite">
            {t('promotions.resultCount', { count: filtered.length })}
          </p>

          {isFiltering && (
            <Button variant="outline" size="sm" onClick={reset} className="w-fit">
              <X aria-hidden />
              {t('promotions.resetFilters')}
            </Button>
          )}

          {filtered.length > 0 && (
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.03 } } }}
              className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3"
            >
              {filtered.map((promotion, index) => (
                <motion.div
                  key={promotion.id}
                  variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
                >
                  <PromotionIdeaCard promotion={promotion} index={index} locale={locale} />
                </motion.div>
              ))}
            </motion.div>
          )}

          {filtered.length === 0 && (
            <Card variant="cream-light" padding="lg" className="items-center py-10 text-center">
              <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-cream">
                <SearchX className="size-7 text-brand-navy" aria-hidden />
              </span>
              <h3 className="text-card-heading">{t('promotions.empty.noResults')}</h3>
              <p className="mt-1 text-small-text text-muted-foreground">{t('promotions.empty.hint')}</p>
              <Button variant="primary" size="sm" className="mt-4" onClick={reset}>
                <Plus aria-hidden />
                {t('promotions.resetFilters')}
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }): JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-11 shrink-0 rounded-[var(--radius-pill)] px-4 text-small-text font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'bg-accent text-brand-black' : 'bg-card text-foreground hover:bg-brand-cream',
      )}
    >
      {label}
    </button>
  );
}
