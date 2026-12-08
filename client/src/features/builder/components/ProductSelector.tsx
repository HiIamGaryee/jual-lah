import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { productsService } from '@/features/products/services/products.service';
import type { Product } from '@/features/products/types/product.types';
import { formatMoney } from '@/utils/money';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/forms/fields';
import { LoadingSpinner } from '@/components/feedback';
import { Card } from '@/components/ui/card';
import { categoryIcon } from '@/features/products/constants';
import { IconContainer } from '@/components/ui/icon-container';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';
import { subscribeProducts } from '@/features/products/repositories/local-products.repository';

interface ProductSelectorProps {
  /** Single-select mode. */
  mode: 'single';
  value: string | null;
  onChange: (productId: string | null) => void;
}

interface ProductMultiSelectorProps {
  /** Multi-select mode. */
  mode: 'multi';
  value: string[];
  onChange: (productIds: string[]) => void;
}

/**
 * Product selector over the merchant's active local products.
 */
export function ProductSelector(props: ProductSelectorProps | ProductMultiSelectorProps): JSX.Element {
  const { t } = useTranslation('common');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = () => { void productsService
      .getActiveProducts()
      .then((result) => {
        if (!cancelled) { setProducts(result); setError(false); }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      }); };
    load();
    const unsubscribe = subscribeProducts(load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  if (error) {
    return <p role="alert" className="text-small-text text-feedback-error">{t('builder.products.loadFailed')}</p>;
  }

  if (products === null) {
    return <LoadingSpinner label={t('common.loading')} />;
  }

  if (products.length === 0) {
    return (
      <Card variant="cream-light" padding="md" className="items-center gap-2 text-center">
        <p className="text-small-text font-semibold">{t('builder.products.empty')}</p>
        <Button asChild variant="brand" size="sm">
          <Link to="/app/products">
            <Plus aria-hidden />
            {t('builder.products.addProduct')}
          </Link>
        </Button>
      </Card>
    );
  }

  const isMulti = props.mode === 'multi';
  const selectedIds = isMulti ? (props as ProductMultiSelectorProps).value : props.value ? [props.value] : [];

  const toggle = (productId: string) => {
    if (isMulti) {
      const current = (props as ProductMultiSelectorProps).value;
      const next = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId];
      (props as ProductMultiSelectorProps).onChange(next);
    } else {
      (props as ProductSelectorProps).onChange(props.value === productId ? null : productId);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <SearchField
        label={t('builder.products.searchLabel')}
        value={search}
        onValueChange={setSearch}
        placeholder={t('builder.products.searchPlaceholder')}
      />
      <div role="listbox" aria-multiselectable={isMulti} className="flex max-h-56 flex-col gap-1 overflow-y-auto">
        {filtered.map((product) => {
          const Icon = categoryIcon(product.category);
          const selected = selectedIds.includes(product.id);
          return (
            <button
              key={product.id}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => toggle(product.id)}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-[var(--radius-badge)] px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                selected ? 'bg-brand-cream ring-1 ring-accent' : 'hover:bg-brand-cream-light',
              )}
            >
              <IconContainer variant={selected ? 'orange' : 'cream'} size="sm">
                <Icon aria-hidden />
              </IconContainer>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-small-text font-semibold">{product.name}</span>
                <span className="text-caption text-muted-foreground tabular-nums" data-financial>
                  {t('builder.products.cost')} {formatMoney(product.costPriceSen)} · {t('builder.products.price')} {formatMoney(product.sellingPriceSen)}
                </span>
              </span>
              {selected && <X className="size-4 shrink-0 text-accent" aria-label={t('builder.products.selected')} />}
            </button>
          );
        })}
        {filtered.length === 0 && (
          <p className="p-3 text-small-text text-muted-foreground">{t('builder.products.noMatch')}</p>
        )}
      </div>
    </div>
  );
}
