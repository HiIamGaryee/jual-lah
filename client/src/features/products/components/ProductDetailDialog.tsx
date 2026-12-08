import { useTranslation } from 'react-i18next';
import { Pencil, Archive, ArchiveRestore, Trash2, AlertTriangle } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { IconContainer } from '@/components/ui/icon-container';
import { formatMoney } from '@/utils/money';
import { calculateProductProfit } from '../utils/product-calculations';
import { categoryIcon } from '../constants';
import type { Product } from '../types/product.types';

interface ProductDetailDialogProps {
  product: Product;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onArchiveToggle: () => void;
  onDelete: () => void;
}

/** Product detail dialog: full read-only info + actions. No raw IDs shown. */
export function ProductDetailDialog({
  product, onOpenChange, onEdit, onArchiveToggle, onDelete,
}: ProductDetailDialogProps): JSX.Element {
  const { t, i18n } = useTranslation('common');
  const Icon = categoryIcon(product.category);
  const profit = calculateProductProfit(product.costPriceSen, product.sellingPriceSen);
  const isArchived = product.status === 'archived';
  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <IconContainer variant={isArchived ? 'cream' : 'orange'}>
              <Icon aria-hidden />
            </IconContainer>
            <div className="flex min-w-0 flex-col">
              <DialogTitle className="text-left">{product.name}</DialogTitle>
              <p className="text-caption text-muted-foreground">
                {t(`categories.${product.category}`)}
                {isArchived && ` · ${t('products.archivedBadge')}`}
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Navy financial summary */}
        <div className="flex flex-col gap-2 rounded-[var(--radius-card-sm)] bg-brand-navy p-4 text-brand-cream">
          <div className="flex justify-between text-small-text">
            <span className="opacity-75">{t('products.detail.cost')}</span>
            <span className="font-semibold tabular-nums" data-financial>{formatMoney(product.costPriceSen)}</span>
          </div>
          <div className="flex justify-between text-small-text">
            <span className="opacity-75">{t('products.detail.price')}</span>
            <span className="font-semibold tabular-nums" data-financial>{formatMoney(product.sellingPriceSen)}</span>
          </div>
          <div className="flex justify-between border-t border-white/15 pt-2 text-small-text">
            <span className="opacity-75">{t('products.detail.profit')}</span>
            <span className="font-extrabold tabular-nums" data-financial>
              {profit.profitSen < 0 ? '−' : ''}{formatMoney(Math.abs(profit.profitSen))}
            </span>
          </div>
          <div className="flex justify-between text-small-text">
            <span className="opacity-75">{t('products.detail.margin')}</span>
            <span className="font-semibold tabular-nums">
              {profit.marginPercent === null ? t('products.card.marginUnavailable') : `${profit.marginPercent}%`}
            </span>
          </div>
          {profit.status === 'loss' && (
            <p className="flex items-center gap-1.5 text-caption font-semibold text-brand-secondary">
              <AlertTriangle className="size-3.5" aria-hidden />
              {t('products.card.belowCost')}
            </p>
          )}
        </div>

        <dl className="flex flex-col gap-2 text-small-text">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('products.detail.unit')}</dt>
            <dd className="font-semibold">{t(`products.units.${product.unit}`)}</dd>
          </div>
          {product.stockQuantity !== null && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t('products.detail.stock')}</dt>
              <dd className="font-semibold tabular-nums">
                {product.stockQuantity} {t(`products.units.${product.unit}`)}
              </dd>
            </div>
          )}
          {product.description && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{t('products.detail.description')}</dt>
              <dd>{product.description}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('products.detail.created')}</dt>
            <dd className="font-semibold">{dateFormat.format(new Date(product.createdAt))}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('products.detail.updated')}</dt>
            <dd className="font-semibold">{dateFormat.format(new Date(product.updatedAt))}</dd>
          </div>
        </dl>

        <DialogFooter className="flex-row flex-wrap gap-2 sm:justify-start">
          <Button variant="primary" size="sm" onClick={onEdit}>
            <Pencil aria-hidden />
            {t('products.actions.edit')}
          </Button>
          <Button variant="outline" size="sm" onClick={onArchiveToggle}>
            {isArchived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
            {isArchived ? t('products.actions.restore') : t('products.actions.archive')}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            className="text-feedback-error focus-visible:ring-feedback-error"
          >
            <Trash2 aria-hidden />
            {t('products.actions.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
