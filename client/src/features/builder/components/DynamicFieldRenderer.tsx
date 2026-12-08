import { useTranslation } from 'react-i18next';
import type { PromotionConfigurationField } from '@jual-lah/shared';
import type { FieldValue } from '../types/builder.types';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldHint, FieldError } from '@/components/ui/label';
import { ProductSelector } from './ProductSelector';
import { ProductQuantityList } from './ProductQuantityList';
import { PackageTiersEditor } from './PackageTiersEditor';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { rmStringToSen } from '@/components/forms/fields';
import { cn } from '@/lib/utils';

interface DynamicFieldRendererProps {
  field: PromotionConfigurationField;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  error?: string;
}

/**
 * Typed dynamic field renderer — the app owns rendering/validation; the
 * dataset only declares WHAT to render. Twelve field types, discriminated by
 * the `type` tag; no arbitrary HTML or expressions from JSON.
 */
export function DynamicFieldRenderer({ field, value, onChange, error }: DynamicFieldRendererProps): JSX.Element {
  const { t } = useTranslation('common');
  const label = field.labelKey;
  const fieldId = `field-${field.key}`;
  const errorText = error ? t(`builder.validation.${error}`) : undefined;

  const hintText = field.helperKey ? field.helperKey.ms : undefined;

  switch (field.type) {
    case 'product_select':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}</Label>
          <ProductSelector
            mode="single"
            value={value?.type === 'product_select' ? value.productId : null}
            onChange={(productId) => onChange({ type: 'product_select', productId })}
          />
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'product_multi_select':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}</Label>
          <ProductSelector
            mode="multi"
            value={value?.type === 'product_multi_select' ? value.productIds : []}
            onChange={(productIds) => onChange({ type: 'product_multi_select', productIds })}
          />
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'product_quantity_list':
      return (
        <div className="flex flex-col gap-1.5">
          <span className="text-small-heading">{label.ms}</span>
          <ProductQuantityList
            value={value?.type === 'product_quantity_list' ? value : { type: 'product_quantity_list', items: [] }}
            onChange={(next) => onChange(next)}
          />
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'currency_sen':
    case 'purchase_threshold':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}{field.required && <span className="text-accent" aria-hidden> *</span>}</Label>
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">RM</span>
            <Input
              id={fieldId}
              inputMode="decimal"
              placeholder="0.00"
              className="pl-12 tabular-nums"
              value={
                value && (value.type === 'currency_sen' || value.type === 'purchase_threshold') && value.sen !== null
                  ? (value.sen / 100).toFixed(2)
                  : ''
              }
              onChange={(e) => {
                const sen = e.target.value.trim() === '' ? null : rmStringToSen(e.target.value);
                if (sen !== null && (!Number.isSafeInteger(sen) || sen > 100_000_000)) return;
                onChange(
                  field.type === 'currency_sen'
                    ? { type: 'currency_sen' as const, sen }
                    : { type: 'purchase_threshold' as const, sen },
                );
              }}
            />
          </div>
          {hintText && !errorText && <FieldHint>{hintText}</FieldHint>}
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'integer_quantity':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}{field.required && <span className="text-accent" aria-hidden> *</span>}</Label>
          <Input
            id={fieldId}
            inputMode="numeric"
            type="number"
            className="tabular-nums"
            value={value?.type === 'integer_quantity' && value.quantity !== null ? String(value.quantity) : ''}
            onChange={(e) => {
              if (e.target.value.trim() === '') { onChange({ type: 'integer_quantity', quantity: null }); return; }
              const quantity = Number(e.target.value);
              if (Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= 1000) onChange({ type: 'integer_quantity', quantity });
            }}
          />
          {hintText && !errorText && <FieldHint>{hintText}</FieldHint>}
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'percentage':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}{field.required && <span className="text-accent" aria-hidden> *</span>}</Label>
          <div className="relative">
            <Input
              id={fieldId}
              inputMode="numeric"
              type="number"
              className="pr-9 text-right tabular-nums"
              value={value?.type === 'percentage' && value.percent !== null ? String(value.percent) : ''}
              onChange={(e) => {
                if (e.target.value.trim() === '') { onChange({ type: 'percentage', percent: null }); return; }
                const percent = Number(e.target.value);
                if (Number.isSafeInteger(percent) && percent >= 0 && percent <= 99) onChange({ type: 'percentage', percent });
              }}
            />
            <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">%</span>
          </div>
          {hintText && !errorText && <FieldHint>{hintText}</FieldHint>}
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'date_range':
    case 'time_range': {
      const rangeValue =
        value?.type === field.type
          ? value
          : field.type === 'date_range'
            ? { type: 'date_range' as const, start: '', end: '' }
            : { type: 'time_range' as const, start: '', end: '' };
      const inputType = field.type === 'date_range' ? 'date' : 'time';
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${fieldId}-start`}>{label.ms}{field.required && <span className="text-accent" aria-hidden> *</span>}</Label>
          <div className="flex items-center gap-2">
            <Input
              id={`${fieldId}-start`}
              type={inputType}
              value={rangeValue.start}
              onChange={(e) =>
                onChange(
                  rangeValue.type === 'date_range'
                    ? { type: 'date_range' as const, start: e.target.value, end: rangeValue.end }
                    : { type: 'time_range' as const, start: e.target.value, end: rangeValue.end },
                )
              }
            />
            <span className="text-muted-foreground" aria-hidden>→</span>
            <Input
              id={`${fieldId}-end`}
              type={inputType}
              aria-label={t('builder.fields.until')}
              value={rangeValue.end}
              onChange={(e) =>
                onChange(
                  rangeValue.type === 'date_range'
                    ? { type: 'date_range' as const, start: rangeValue.start, end: e.target.value }
                    : { type: 'time_range' as const, start: rangeValue.start, end: e.target.value },
                )
              }
            />
          </div>
          {hintText && !errorText && <FieldHint>{hintText}</FieldHint>}
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );
    }

    case 'customer_group':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}{field.required && <span className="text-accent" aria-hidden> *</span>}</Label>
          <Select
            value={value?.type === 'customer_group' ? value.group ?? '' : ''}
            onValueChange={(group) => onChange({ type: 'customer_group', group: group || null })}
          >
            <SelectTrigger id={fieldId}>
              <SelectValue placeholder={t('builder.fields.selectOption')} />
            </SelectTrigger>
            <SelectContent>
              {/* Options come from the field's documented enum values when the
                  dataset declares them; otherwise the generic groups. */}
              {customerGroupOptions(field).map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hintText && !errorText && <FieldHint>{hintText}</FieldHint>}
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'optional_text':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}</Label>
          <Textarea
            id={fieldId}
            maxLength={500}
            value={value?.type === 'optional_text' ? value.text : ''}
            onChange={(e) => onChange({ type: 'optional_text', text: e.target.value })}
          />
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    case 'package_tiers':
      return (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={fieldId}>{label.ms}</Label>
          <PackageTiersEditor value={value?.type === 'package_tiers' ? value : { type: 'package_tiers', tiers: [] }} onChange={onChange} />
          {errorText && <FieldError>{errorText}</FieldError>}
        </div>
      );

    default:
      return <></>;
  }
}

function customerGroupOptions(field: PromotionConfigurationField): Array<{ value: string; label: string }> {
  // Known semantics: discount-type switches and product-rule switches.
  if (field.key === 'discountType' || field.key === 'pricingMechanism') {
    return [
      { value: 'percentage', label: 'Percentage (%)' },
      { value: 'fixed_amount', label: 'Fixed Amount (RM)' },
    ];
  }
  if (field.key === 'freeProductRule' || field.key === 'repeatedItemPolicy') {
    return [
      { value: 'same_product', label: 'Same product' },
      { value: 'different_product', label: 'Different product' },
    ];
  }
  return [{ value: 'general', label: 'General' }];
}

export { cn };
