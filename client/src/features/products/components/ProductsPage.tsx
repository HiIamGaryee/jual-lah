import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { m as motion } from 'motion/react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/forms/fields';
import { ProductCard } from './ProductCard';
import { ProductFormDialog } from './ProductFormDialog';
import { ProductDetailDialog } from './ProductDetailDialog';
import { ProductDeleteDialog } from './ProductDeleteDialog';
import { useProducts, useProductSummary } from '../hooks/useProducts';
import { productsService } from '../services/products.service';
import { PRODUCT_CATEGORIES, PRODUCT_SORT_OPTIONS } from '../constants';
import { CardSkeleton, ErrorState } from '@/components/feedback';
import { SearchField } from '@/components/forms/fields';
import { PageHeader } from '@/components/navigation/headers';
import { Plus, SearchX, PackageOpen, ArrowLeft, ArrowRight } from 'lucide-react';
import type { Product, ProductCategory } from '../types/product.types';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type DialogState =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'edit'; product: Product }
  | { kind: 'detail'; product: Product }
  | { kind: 'delete'; product: Product };

/** Debounced search (300ms) — no request per keystroke. */
function useDebouncedSearch(onSearch: (value: string) => void) {
  const [value, setValue] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onSearch(value);
    }, 300);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [value, onSearch]);

  return { value, setValue };
}

/**
 * My Products page — summary, search, category filters, sort, grid,
 * and full CRUD via dialogs. Merchant data comes from local browser storage.
 */
export default function ProductsPage(): JSX.Element {
  const { t } = useTranslation('common');
  const { query, items, pagination, status, setSearch, setCategory, setStatusFilter, setSort, setPage, refresh, afterMutation } = useProducts();
  const summary = useProductSummary();
  const search = useDebouncedSearch(setSearch);
  const [dialog, setDialog] = useState<DialogState>({ kind: 'none' });

  const handleCreated = (_created: Product) => {
    setDialog({ kind: 'none' });
    toast.success(t('products.notifications.created'));
    refresh();
    void summary.refresh();
  };

  const handleUpdated = (updated: Product) => {
    setDialog({ kind: 'none' });
    toast.success(t('products.notifications.updated'));
    afterMutation(updated);
    void summary.refresh();
  };

  const handleDeleted = () => {
    setDialog({ kind: 'none' });
    toast.success(t('products.notifications.deleted'));
    refresh();
    void summary.refresh();
  };

  const handleArchiveToggle = async (product: Product) => {
    try {
      const updated =
        product.status === 'active'
          ? await productsService.archiveProduct(product.id)
          : await productsService.restoreProduct(product.id);
      toast.success(
        updated.status === 'archived'
          ? t('products.notifications.archived')
          : t('products.notifications.restored'),
      );
      afterMutation(updated);
      void summary.refresh();
    } catch {
      toast.error(t('products.notifications.actionFailed'));
    }
  };

  const isEmpty = status === 'ready' && items.length === 0;
  const isSearchActive = (query.search ?? '').trim().length > 0 || query.category !== undefined;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t('products.title')}
        description={t('products.description')}
        action={
          <Button variant="primary" onClick={() => setDialog({ kind: 'create' })}>
            <Plus aria-hidden />
            {t('products.addCta')}
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        <SummaryCard
          label={t('products.summary.totalActive')}
          value={summary.status === 'ready' ? summary.summary?.totalActive : null}
          loading={summary.status === 'loading'}
          error={summary.status === 'error'}
        />
        <SummaryCard
          label={t('products.summary.categories')}
          value={summary.status === 'ready' ? summary.summary?.categoriesUsed : null}
          loading={summary.status === 'loading'}
          error={summary.status === 'error'}
        />
        <SummaryCard
          label={t('products.summary.totalSaved')}
          value={summary.status === 'ready' ? summary.summary?.totalSaved : null}
          loading={summary.status === 'loading'}
          error={summary.status === 'error'}
        />
      </div>

      {/* Search + sort row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchField
            label={t('products.searchLabel')}
            value={search.value}
            onValueChange={search.setValue}
            placeholder={t('products.searchPlaceholder')}
          />
        </div>
        <SelectField
          label={t('products.sortLabel')}
          value={query.sort}
          onValueChange={(v) => setSort(v as never)}
          options={PRODUCT_SORT_OPTIONS.map((o) => ({
            value: o.id,
            label: t(`products.sorts.${o.labelKey}`),
          }))}
        />
      </div>

      {/* Status tabs + category chips */}
      <div className="flex flex-col gap-2.5">
        <div role="tablist" aria-label={t('products.statusTabs.label')} className="flex gap-2">
          {(['active', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={query.status === tab}
              onClick={() => setStatusFilter(tab)}
              className={cn(
                'min-h-11 rounded-[var(--radius-pill)] px-4 text-small-text font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                query.status === tab
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-foreground hover:bg-brand-cream',
              )}
            >
              {t(`products.statusTabs.${tab}`)}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label={t('products.categoryFiltersLabel')}
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:thin]"
        >
          <CategoryChip
            label={t('products.allCategories')}
            active={query.category === undefined}
            onClick={() => setCategory(undefined)}
          />
          {PRODUCT_CATEGORIES.map((cat) => (
            <CategoryChip
              key={cat.id}
              label={t(`categories.${cat.labelKey}`)}
              active={query.category === cat.id}
              onClick={() => setCategory(query.category === cat.id ? undefined : (cat.id as ProductCategory))}
            />
          ))}
        </div>
      </div>

      {/* Content */}
      {status === 'loading' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      )}

      {status === 'error' && (
        <ErrorState
          title={t('products.errors.loadFailed')}
          description={t('common.retryHint')}
          onRetry={refresh}
        />
      )}

      {status === 'ready' && isEmpty && !isSearchActive && query.status === 'active' && (
        <EmptyProducts onAdd={() => setDialog({ kind: 'create' })} />
      )}

      {status === 'ready' && isEmpty && (isSearchActive || query.status === 'archived') && (
        <Card variant="cream-light" padding="lg" className="items-center py-10 text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-cream">
            {isSearchActive ? (
              <SearchX className="size-7 text-brand-navy" aria-hidden />
            ) : (
              <PackageOpen className="size-7 text-brand-navy" aria-hidden />
            )}
          </span>
          <h3 className="text-card-heading">{t('products.empty.noResults')}</h3>
          {(query.search ?? '').trim() && (
            <button
              type="button"
              onClick={() => {
                search.setValue('');
                setCategory(undefined);
              }}
              className="mt-3 min-h-11 rounded-[var(--radius-pill)] bg-brand-black px-5 text-small-text font-semibold text-brand-cream"
            >
              {t('products.empty.clearSearch')}
            </button>
          )}
          {query.status === 'archived' && !isSearchActive && (
            <p className="mt-2 text-small-text text-muted-foreground">{t('products.empty.noArchived')}</p>
          )}
        </Card>
      )}

      {status === 'ready' && items.length > 0 && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.04 } } }}
          className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((product) => (
            <motion.div key={product.id} variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}>
              <ProductCard
                product={product}
                onOpen={() => setDialog({ kind: 'detail', product })}
                onEdit={() => setDialog({ kind: 'edit', product })}
                onArchiveToggle={() => void handleArchiveToggle(product)}
                onDelete={() => setDialog({ kind: 'delete', product })}
              />
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1}
            onClick={() => setPage(pagination.page - 1)}
          >
            <ArrowLeft aria-hidden />
            {t('products.pagination.prev')}
          </Button>
          <span className="text-small-text font-medium tabular-nums">
            {pagination.page} / {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setPage(pagination.page + 1)}
          >
            {t('products.pagination.next')}
            <ArrowRight aria-hidden />
          </Button>
        </div>
      )}

      {/* Dialogs */}
      {dialog.kind === 'create' && (
        <ProductFormDialog
          open
          onOpenChange={(open) => !open && setDialog({ kind: 'none' })}
          onSaved={handleCreated}
        />
      )}
      {dialog.kind === 'edit' && (
        <ProductFormDialog
          open
          product={dialog.product}
          onOpenChange={(open) => !open && setDialog({ kind: 'none' })}
          onSaved={handleUpdated}
        />
      )}
      {dialog.kind === 'detail' && (
        <ProductDetailDialog
          product={dialog.product}
          onOpenChange={(open) => !open && setDialog({ kind: 'none' })}
          onEdit={() => setDialog({ kind: 'edit', product: dialog.product })}
          onArchiveToggle={() => {
            void handleArchiveToggle(dialog.product);
            setDialog({ kind: 'none' });
          }}
          onDelete={() => setDialog({ kind: 'delete', product: dialog.product })}
        />
      )}
      {dialog.kind === 'delete' && (
        <ProductDeleteDialog
          product={dialog.product}
          onOpenChange={(open) => !open && setDialog({ kind: 'none' })}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}

function SummaryCard({
  label, value, loading, error,
}: {
  label: string;
  value: number | null | undefined;
  loading: boolean;
  error: boolean;
}): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="cream-light" padding="md" className="gap-1">
      <span className="text-caption font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      {loading && <span className="text-financial text-brand-cream">···</span>}
      {error && (
        <span className="text-small-text font-semibold text-feedback-error" role="status">
          {t('products.summary.unavailable')}
        </span>
      )}
      {!loading && !error && (
        <span className="text-financial tabular-nums" data-financial>
          {value ?? 0}
        </span>
      )}
    </Card>
  );
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }): JSX.Element {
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

function EmptyProducts({ onAdd }: { onAdd: () => void }): JSX.Element {
  const { t } = useTranslation('common');
  return (
    <Card variant="cream-light" padding="lg" className="items-center py-12 text-center">
      <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-cream">
        <PackageOpen className="size-9 text-brand-navy" aria-hidden />
      </span>
      <h3 className="text-card-heading">{t('products.empty.title')}</h3>
      <p className="mt-1 max-w-sm text-small-text text-muted-foreground">
        {t('products.empty.description')}
      </p>
      <Button variant="brand" size="lg" className="mt-5" onClick={onAdd}>
        <Plus aria-hidden />
        {t('products.addCta')}
      </Button>
    </Card>
  );
}
