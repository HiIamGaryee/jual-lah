import { useTranslation } from 'react-i18next';
import { productsService } from '@/features/products/services/products.service';
import type { Product } from '@/features/products/types/product.types';
import { QuantityField } from '@/components/forms/fields';
import { formatMoney } from '@/utils/money';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FieldValue } from '../types/builder.types';
import { subscribeProducts } from '@/features/products/repositories/local-products.repository';
import { Link } from 'react-router-dom';

interface ProductQuantityListProps {
  value: Extract<FieldValue, { type: 'product_quantity_list' }>;
  onChange: (value: Extract<FieldValue, { type: 'product_quantity_list' }>) => void;
}

/**
 * Product × quantity editor for bundle-style promotions. Prevents duplicate
 * product entries within one list; quantities are positive integers.
 */
export function ProductQuantityList({ value, onChange }: ProductQuantityListProps): JSX.Element {
  const { t } = useTranslation('common');
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState(false);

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

  const byId = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  /** Products not yet in the list (duplicate prevention). */
  const available = useMemo(
    () => products.filter((p) => !value.items.some((item) => item.productId === p.id)),
    [products, value.items],
  );

  if (error) {
    return <p role="alert" className="text-small-text text-feedback-error">{t('builder.products.loadFailed')}</p>;
  }

  if (products.length === 0) {
    return (
      <p className="text-small-text text-muted-foreground">
        {t('builder.products.empty')}
        {' '}
        <Link to="/app/products" className="font-semibold text-accent underline underline-offset-2">
          {t('builder.products.addProduct')}
        </Link>
      </p>
    );
  }

  const addProduct = () => {
    const first = available[0];
    if (!first) return;
    onChange({ ...value, items: [...value.items, { productId: first.id, quantity: 1 }] });
  };

  const setQuantity = (productId: string, quantity: number) => {
    onChange({
      ...value,
      items: value.items.map((item) => (item.productId === productId ? { ...item, quantity } : item)),
    });
  };

  const removeProduct = (productId: string) => {
    onChange({ ...value, items: value.items.filter((item) => item.productId !== productId) });
  };

  return (
    <div className="flex flex-col gap-2">
      {value.items.map((item) => {
        const product = byId.get(item.productId);
        if (!product) return null;
        return (
          <div
            key={item.productId}
            className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card-sm)] bg-card p-3"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-small-text font-semibold">{product.name}</span>
              <span className="text-caption text-muted-foreground tabular-nums" data-financial>
                {formatMoney(product.costPriceSen)} · {formatMoney(product.sellingPriceSen)}
              </span>
            </div>
            <div className="w-[150px]">
              <QuantityField
                label={t('builder.fields.quantity')}
                value={item.quantity}
                onChangeValue={(q) => setQuantity(item.productId, q)}
                min={1}
                max={99}
              />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('builder.fields.removeProduct', { name: product.name })}
              onClick={() => removeProduct(item.productId)}
              className="text-feedback-error"
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        );
      })}
      <Button
        variant="outline"
        size="sm"
        onClick={addProduct}
        disabled={available.length === 0}
        className="w-fit"
      >
        <Plus aria-hidden />
        {t('builder.fields.addProduct')}
      </Button>
    </div>
  );
}
