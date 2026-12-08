import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { parseMoneySen } from '@/utils/money';
import { ProductQuantityList } from './ProductQuantityList';
import type { FieldValue } from '../types/builder.types';

type PackageValue = Extract<FieldValue, { type: 'package_tiers' }>;

export function PackageTiersEditor({ value, onChange }: { value: PackageValue; onChange: (value: PackageValue) => void }): JSX.Element {
  const { t } = useTranslation('common');
  const update = (index: number, patch: Partial<PackageValue['tiers'][number]>) => onChange({ type: 'package_tiers', tiers: value.tiers.map((tier, position) => position === index ? { ...tier, ...patch } : tier) });

  return <div className="flex flex-col gap-3">
    {value.tiers.map((tier, index) => <div key={index} className="flex flex-col gap-3 rounded-[var(--radius-card-sm)] border border-border bg-card p-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-36 flex-1 flex-col gap-1 text-small-text font-semibold">{t('builder.packageTiers.label')}<Input value={tier.label} maxLength={40} onChange={(event) => update(index, { label: event.target.value })} /></label>
        <label className="flex min-w-32 flex-1 flex-col gap-1 text-small-text font-semibold">{t('builder.packageTiers.price')}<Input inputMode="decimal" value={tier.priceSen ? (tier.priceSen / 100).toFixed(2) : ''} onChange={(event) => { if (!event.target.value.trim()) { update(index, { priceSen: 0 }); return; } try { update(index, { priceSen: parseMoneySen(event.target.value) }); } catch { /* Keep the last valid amount. */ } }} /></label>
        <Button variant="ghost" size="icon-sm" aria-label={t('builder.packageTiers.remove')} onClick={() => onChange({ type: 'package_tiers', tiers: value.tiers.filter((_, position) => position !== index) })}><Trash2 aria-hidden /></Button>
      </div>
      <ProductQuantityList value={{ type: 'product_quantity_list', items: tier.items }} onChange={(next) => update(index, { items: next.items })} />
    </div>)}
    <Button variant="outline" size="sm" className="w-fit" disabled={value.tiers.length >= 4} onClick={() => onChange({ type: 'package_tiers', tiers: [...value.tiers, { label: '', priceSen: 0, items: [] }] })}><Plus aria-hidden />{t('builder.packageTiers.add')}</Button>
  </div>;
}
