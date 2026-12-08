import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { m as motion } from 'motion/react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TextField, SelectField, FormSection } from '@/components/forms/fields';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldHint, FieldError } from '@/components/ui/label';
import { rmStringToSen } from '@/components/forms/fields';
import { formatMoney } from '@/utils/money';
import { productsService } from '../services/products.service';
import { calculateProductProfit } from '../utils/product-calculations';
import { productFormSchema } from '../types/product.types';
import { PRODUCT_CATEGORIES, PRODUCT_UNITS } from '../constants';
import type { Product, ProductFormValues } from '../types/product.types';

const EMPTY_FORM: ProductFormValues = {
  name: '',
  category: 'food',
  costPrice: '',
  sellingPrice: '',
  unit: 'unit',
  description: '',
  stockQuantity: '',
};

/** Navy live profit panel — recalculates instantly as prices change. */
function LiveProfitPreview({ costPrice, sellingPrice }: { costPrice: string; sellingPrice: string }): JSX.Element {
  const { t } = useTranslation('common');
  const costSen = costPrice.trim() === '' ? 0 : rmStringToSen(costPrice) || 0;
  const priceSen = sellingPrice.trim() === '' ? 0 : rmStringToSen(sellingPrice) || 0;
  const profit = calculateProductProfit(costSen, priceSen);

  return (
    <motion.div
      key={profit.status}
      initial={{ opacity: 0.6 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-1.5 rounded-[var(--radius-card-sm)] bg-brand-navy p-4 text-brand-cream"
      aria-live="polite"
    >
      <div className="flex justify-between text-small-text">
        <span className="opacity-75">{t('products.form.costPreview')}</span>
        <span className="font-semibold tabular-nums" data-financial>{formatMoney(costSen)}</span>
      </div>
      <div className="flex justify-between text-small-text">
        <span className="opacity-75">{t('products.form.pricePreview')}</span>
        <span className="font-semibold tabular-nums" data-financial>{formatMoney(priceSen)}</span>
      </div>
      <div className="flex justify-between border-t border-white/15 pt-1.5 text-small-text">
        <span className="opacity-75">{t('products.form.profitPreview')}</span>
        <span className="font-extrabold tabular-nums" data-financial>
          {profit.profitSen < 0 ? '−' : ''}{formatMoney(Math.abs(profit.profitSen))}
        </span>
      </div>
      <div className="flex justify-between text-small-text">
        <span className="opacity-75">{t('products.form.marginPreview')}</span>
        <span className="font-semibold tabular-nums">
          {profit.marginPercent === null ? t('products.card.marginUnavailable') : `${profit.marginPercent}%`}
        </span>
      </div>
      <p className="text-caption" role="status">
        {profit.status === 'profit' && t('products.form.hintProfit')}
        {profit.status === 'break-even' && t('products.form.hintBreakEven')}
        {profit.status === 'loss' && (
          <span className="flex items-center gap-1.5 font-semibold text-brand-secondary">
            <AlertTriangle className="size-3.5" aria-hidden />
            {t('products.form.hintLoss')}
          </span>
        )}
        {profit.status === 'zero-price' && t('products.form.hintZeroPrice')}
      </p>
    </motion.div>
  );
}

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (product: Product) => void;
  /** Present → edit mode with prefilled values. */
  product?: Product;
}

/** Add/Edit product dialog (shared form). Mobile renders as a bottom sheet. */
export function ProductFormDialog({ open, onOpenChange, onSaved, product }: ProductFormDialogProps): JSX.Element {
  const { t } = useTranslation('common');
  const [values, setValues] = useState<ProductFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isEdit = product !== undefined;

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    setErrors({});
    setValues(
      product
        ? {
            name: product.name,
            category: product.category,
            costPrice: (product.costPriceSen / 100).toFixed(2),
            sellingPrice: (product.sellingPriceSen / 100).toFixed(2),
            unit: product.unit,
            description: product.description ?? '',
            stockQuantity: product.stockQuantity === null ? '' : String(product.stockQuantity),
          }
        : EMPTY_FORM,
    );
  }, [open, product]);

  const setField = (field: keyof ProductFormValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '' }));
  };

  const validate = (): boolean => {
    const result = productFormSchema.safeParse(values);
    if (result.success) {
      setErrors({});
      return true;
    }
    const next: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!next[key]) next[key] = issue.message;
    }
    setErrors(next);
    return false;
  };

  const submit = async () => {
    if (submittingRef.current || !validate()) return;
    submittingRef.current = true;
    setSubmitting(true);
    setServerError(null);
    try {
      const saved = isEdit
        ? await productsService.updateProduct(product.id, values)
        : await productsService.createProduct(values);
      onSaved(saved);
    } catch (err) {
      // Keep user input; show the error; do NOT close the dialog.
      setServerError(err instanceof Error ? err.message : 'NETWORK');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? t('products.form.editTitle') : t('products.form.addTitle')}</DialogTitle>
          <DialogDescription>{t('products.form.description')}</DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[55dvh] flex-col gap-4 overflow-y-auto pr-1">
          <FormSection title={t('products.form.sectionDetails')}>
            <TextField
              label={t('products.form.name')}
              placeholder={t('products.form.namePlaceholder')}
              value={values.name}
              onChange={(e) => setField('name', e.target.value)}
              error={errors.name ? t(`products.validation.${errors.name}`) : undefined}
              required
              maxLength={100}
            />
            <SelectField
              label={t('products.form.category')}
              value={values.category}
              onValueChange={(v) => setField('category', v)}
              options={PRODUCT_CATEGORIES.map((c) => ({
                value: c.id,
                label: t(`categories.${c.labelKey}`),
              }))}
              error={errors.category ? t(`products.validation.${errors.category}`) : undefined}
              required
            />
            <SelectField
              label={t('products.form.unit')}
              value={values.unit}
              onValueChange={(v) => setField('unit', v)}
              options={PRODUCT_UNITS.map((u) => ({
                value: u.id,
                label: t(`products.units.${u.labelKey}`),
              }))}
            />
          </FormSection>

          <FormSection title={t('products.form.sectionPricing')}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="product-cost">{t('products.form.cost')}</Label>
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">RM</span>
                <Input
                  id="product-cost"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={values.costPrice}
                  onChange={(e) => setField('costPrice', e.target.value)}
                  className="pl-12 tabular-nums"
                />
              </div>
              <FieldHint>{t('products.form.costHint')}</FieldHint>
              {errors.costPrice && <FieldError>{t(`products.validation.${errors.costPrice}`)}</FieldError>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="product-price">{t('products.form.price')}</Label>
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">RM</span>
                <Input
                  id="product-price"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={values.sellingPrice}
                  onChange={(e) => setField('sellingPrice', e.target.value)}
                  className="pl-12 tabular-nums"
                />
              </div>
              <FieldHint>{t('products.form.priceHint')}</FieldHint>
              {errors.sellingPrice && <FieldError>{t(`products.validation.${errors.sellingPrice}`)}</FieldError>}
            </div>

            {/* Live preview — updates instantly, no backend round-trip */}
            <LiveProfitPreview costPrice={values.costPrice} sellingPrice={values.sellingPrice} />
          </FormSection>

          <FormSection title={t('products.form.sectionExtra')}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="product-stock">{t('products.form.stock')}</Label>
              <Input
                id="product-stock"
                inputMode="numeric"
                placeholder={t('products.form.stockPlaceholder')}
                value={values.stockQuantity}
                onChange={(e) => setField('stockQuantity', e.target.value)}
                className="tabular-nums"
              />
              <FieldHint>{t('products.form.stockHint')}</FieldHint>
              {errors.stockQuantity && <FieldError>{t(`products.validation.${errors.stockQuantity}`)}</FieldError>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="product-desc">{t('products.form.descriptionLabel')}</Label>
              <Textarea
                id="product-desc"
                placeholder={t('products.form.descriptionPlaceholder')}
                value={values.description}
                onChange={(e) => setField('description', e.target.value)}
                maxLength={500}
              />
              {errors.description && <FieldError>{t(`products.validation.${errors.description}`)}</FieldError>}
            </div>
          </FormSection>

          {serverError && (
            <p role="alert" className="rounded-[var(--radius-card-sm)] bg-feedback-error-surface p-3 text-small-text font-medium text-feedback-error">
              {t('products.errors.saveFailed')}
            </p>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={submitting}>{t('common.cancel')}</Button>
          </DialogClose>
          <Button variant="primary" loading={submitting} onClick={() => void submit()}>
            {isEdit ? t('products.form.saveEdit') : t('products.form.saveNew')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
