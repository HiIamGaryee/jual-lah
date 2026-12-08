import { useTranslation } from 'react-i18next';
import { MoreVertical, Pencil, Archive, ArchiveRestore, Trash2, AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { IconContainer } from '@/components/ui/icon-container';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { formatMoney } from '@/utils/money';
import { calculateProductProfit } from '../utils/product-calculations';
import { categoryIcon } from '../constants';
import type { Product } from '../types/product.types';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  onOpen: () => void;
  onEdit: () => void;
  onArchiveToggle: () => void;
  onDelete: () => void;
}

/** Product card: category icon, name, prices and a navy financial summary. */
export function ProductCard({ product, onOpen, onEdit, onArchiveToggle, onDelete }: ProductCardProps): JSX.Element {
  const { t } = useTranslation('common');
  const Icon = categoryIcon(product.category);
  const profit = calculateProductProfit(product.costPriceSen, product.sellingPriceSen);
  const isArchived = product.status === 'archived';

  return (
    <Card
      variant="cream-light"
      padding="md"
      interactive
      onClick={onOpen}
      className={cn('h-full gap-3', isArchived && 'opacity-70')}
      aria-label={product.name}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <IconContainer variant={isArchived ? 'cream' : 'orange'} size="sm">
            <Icon aria-hidden />
          </IconContainer>
          <div className="flex min-w-0 flex-col">
            <h3 className="truncate text-small-heading leading-tight">{product.name}</h3>
            <span className="text-caption text-muted-foreground">
              {t(`categories.${product.category}`)}
              {isArchived && ` · ${t('products.archivedBadge')}`}
            </span>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t('products.actions.menuLabel', { name: product.name })}
            onClick={(e) => e.stopPropagation()}
            className="flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-muted-foreground hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MoreVertical className="size-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil aria-hidden />
              {t('products.actions.edit')}
            </DropdownMenuItem>
            {isArchived ? (
              <DropdownMenuItem onSelect={onArchiveToggle}>
                <ArchiveRestore aria-hidden />
                {t('products.actions.restore')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={onArchiveToggle}>
                <Archive aria-hidden />
                {t('products.actions.archive')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={onDelete}
              className="text-feedback-error focus:bg-feedback-error-surface focus:text-feedback-error"
            >
              <Trash2 aria-hidden />
              {t('products.actions.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Navy financial summary */}
      <div className="flex flex-col gap-1.5 rounded-[var(--radius-card-sm)] bg-brand-navy p-3 text-brand-cream">
        <div className="flex items-center justify-between text-caption">
          <span className="opacity-75">{t('products.card.cost')}</span>
          <span className="font-semibold tabular-nums" data-financial>{formatMoney(product.costPriceSen)}</span>
        </div>
        <div className="flex items-center justify-between text-caption">
          <span className="opacity-75">{t('products.card.price')}</span>
          <span className="font-semibold tabular-nums" data-financial>{formatMoney(product.sellingPriceSen)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-white/15 pt-1.5">
          <span className="text-caption opacity-75">{t('products.card.profit')}</span>
          <span className="text-small-text font-extrabold tabular-nums" data-financial>
            {profit.profitSen < 0 ? '−' : ''}{formatMoney(Math.abs(profit.profitSen))}
          </span>
        </div>
        <div className="flex items-center justify-between text-caption">
          <span className="opacity-75">{t('products.card.margin')}</span>
          <span className="font-semibold tabular-nums">
            {profit.marginPercent === null ? t('products.card.marginUnavailable') : `${profit.marginPercent}%`}
          </span>
        </div>
      </div>

      {/* Loss warning: icon + text, never color alone */}
      {profit.status === 'loss' && (
        <p className="flex items-center gap-1.5 text-caption font-semibold text-feedback-warning" role="status">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          {t('products.card.belowCost')}
        </p>
      )}
      {profit.status === 'break-even' && (
        <p className="text-caption text-muted-foreground">{t('products.card.breakEven')}</p>
      )}
      {product.stockQuantity !== null && (
        <p className="text-caption text-muted-foreground tabular-nums">
          {t('products.card.stock')}: {product.stockQuantity} {t(`products.units.${product.unit}`)}
        </p>
      )}
    </Card>
  );
}
