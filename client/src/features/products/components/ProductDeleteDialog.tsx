import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { productsService } from '../services/products.service';
import type { Product } from '../types/product.types';
import { toast } from 'sonner';

interface ProductDeleteDialogProps {
  product: Product;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

/** Destructive confirmation — explicit two-step, never an instant delete. */
export function ProductDeleteDialog({ product, onOpenChange, onDeleted }: ProductDeleteDialogProps): JSX.Element {
  const { t } = useTranslation('common');
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await productsService.deleteProduct(product.id);
      onDeleted();
    } catch {
      toast.error(t('products.notifications.deleteFailed'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('products.delete.title')}</DialogTitle>
          <DialogDescription>{t('products.delete.description')}</DialogDescription>
        </DialogHeader>
        <p className="rounded-[var(--radius-card-sm)] bg-brand-cream-light p-3 text-small-text font-semibold text-brand-black">
          {product.name}
        </p>
        <DialogFooter>
          <Button variant="outline" disabled={deleting} onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="destructive" loading={deleting} onClick={() => void confirmDelete()}>
            <Trash2 aria-hidden />
            {t('products.delete.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
