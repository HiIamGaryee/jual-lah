import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, AlertTriangle, CheckCircle2, XCircle, Info } from 'lucide-react';
import { SectionHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { QuantityField, CurrencyField, PercentageField } from '@/components/forms/fields';
import {
  ProfitValue,
  MarginIndicator,
  CostProfitBar,
} from '@/components/financial';
import { calculateDemo, DEMO_PRODUCTS, type DemoSelection } from '../utils/demo-calculator';
import { rmStringToSen } from '@/components/forms/fields';

/** Default demo state: Nasi Lemak + Teh Ais at RM6.50 (the spec example). */
const DEFAULT_SELECTIONS: DemoSelection[] = DEMO_PRODUCTS.map((product) => ({
  productId: product.id,
  quantity: product.id === 'nasi-lemak' || product.id === 'teh-ais' ? 1 : 0,
}));

const DEFAULT_STATE = {
  selections: DEFAULT_SELECTIONS,
  promoPrice: '6.50',
  extraCost: '0.00',
  targetMargin: 0,
};

/**
 * Interactive public promotion demo. All calculations run through the pure
 * `calculateDemo` utility (integer sen, unit-tested). Presentation only —
 * no data is saved and no AI is called.
 */
export function InteractivePromoDemo(): JSX.Element {
  const { t } = useTranslation('common');
  const [selections, setSelections] = useState<DemoSelection[]>(DEFAULT_STATE.selections);
  const [promoPrice, setPromoPrice] = useState(DEFAULT_STATE.promoPrice);
  const [extraCost, setExtraCost] = useState(DEFAULT_STATE.extraCost);
  const [targetMargin, setTargetMargin] = useState(DEFAULT_STATE.targetMargin);

  const result = useMemo(
    () =>
      calculateDemo({
        selections,
        promoPriceSen: rmStringToSen(promoPrice),
        extraCostSen: rmStringToSen(extraCost),
        targetMarginPercent: targetMargin,
      }),
    [selections, promoPrice, extraCost, targetMargin],
  );

  const toggleProduct = (productId: string, checked: boolean) => {
    setSelections((prev) =>
      prev.map((s) => (s.productId === productId ? { ...s, quantity: checked ? 1 : 0 } : s)),
    );
  };

  const setQuantity = (productId: string, quantity: number) => {
    setSelections((prev) =>
      prev.map((s) => (s.productId === productId ? { ...s, quantity } : s)),
    );
  };

  const reset = () => {
    setSelections(DEFAULT_STATE.selections);
    setPromoPrice(DEFAULT_STATE.promoPrice);
    setExtraCost(DEFAULT_STATE.extraCost);
    setTargetMargin(DEFAULT_STATE.targetMargin);
  };

  const STATUS_META = {
    'no-selection': {
      icon: Info,
      tone: 'bg-brand-cream text-brand-navy',
      key: 'noSelection',
    },
    'below-cost': {
      icon: XCircle,
      tone: 'bg-feedback-error-surface text-feedback-error',
      key: 'belowCost',
    },
    'below-target': {
      icon: AlertTriangle,
      tone: 'bg-feedback-warning-surface text-feedback-warning',
      key: 'belowTarget',
    },
    'on-target': {
      icon: CheckCircle2,
      tone: 'bg-feedback-success-surface text-feedback-success',
      key: 'onTarget',
    },
  } as const;
  const StatusIcon = STATUS_META[result.status].icon;

  return (
    <section id="demo" className="scroll-mt-24 py-14 lg:py-20">
      <SectionHeader eyebrow={t('landing.demo.eyebrow')} title={t('landing.demo.title')} />
      <p className="mt-3 max-w-2xl text-body-large text-muted-foreground">
        {t('landing.demo.description')}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        {/* Left: controls */}
        <Card variant="cream-light" padding="lg" className="gap-5">
          <div className="flex flex-col gap-3">
            {DEMO_PRODUCTS.map((product) => {
              const selection = selections.find((s) => s.productId === product.id);
              const checked = (selection?.quantity ?? 0) > 0;
              const inputId = `demo-qty-${product.id}`;
              return (
                <div
                  key={product.id}
                  className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card-sm)] bg-card p-3"
                >
                  <div className="flex min-w-[150px] flex-1 items-center gap-3">
                    <Checkbox
                      id={`demo-check-${product.id}`}
                      checked={checked}
                      onCheckedChange={(v) => toggleProduct(product.id, v === true)}
                      aria-label={t(`landing.demo.products.${product.nameKey}`)}
                    />
                    <div className="flex flex-col">
                      <label htmlFor={`demo-check-${product.id}`} className="text-small-text font-semibold">
                        {t(`landing.demo.products.${product.nameKey}`)}
                      </label>
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {t('landing.demo.costLabel')} RM {(product.unitCostSen / 100).toFixed(2)} · {t('landing.demo.priceLabel')} RM {(product.normalPriceSen / 100).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div id={inputId}>
                    <QuantityField
                      label={t('landing.demo.quantityLabel')}
                      value={selection?.quantity ?? 0}
                      onChangeValue={(v) => setQuantity(product.id, v)}
                      min={0}
                      max={99}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <CurrencyField
            label={t('landing.demo.promoPriceLabel')}
            value={promoPrice}
            onChangeValue={setPromoPrice}
            hint={t('landing.demo.promoPriceHint')}
          />
          <CurrencyField
            label={t('landing.demo.extraCostLabel')}
            value={extraCost}
            onChangeValue={setExtraCost}
            hint={t('landing.demo.extraCostHint')}
          />
          <PercentageField
            label={t('landing.demo.targetMarginLabel')}
            value={targetMargin}
            onChangeValue={setTargetMargin}
            min={0}
            max={99}
            hint={t('landing.demo.targetMarginHint')}
          />
          <Button variant="outline" onClick={reset} className="self-start">
            <RotateCcw aria-hidden />
            {t('landing.demo.reset')}
          </Button>
        </Card>

        {/* Right: live navy summary */}
        <Card variant="navy" padding="lg" className="gap-5" aria-live="polite">
          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-bold uppercase tracking-wider text-brand-cream/70">
              {t('landing.demo.contributionLabel')}
            </span>
            {result.hasSelection ? (
              <ProfitValue
                amountSen={result.contributionSen}
                targetMarginPercent={result.status === 'below-target' ? targetMargin : undefined}
                actualMarginPercent={result.marginPercent ?? undefined}
                className="[&_span]:!text-brand-cream [&_svg]:!text-brand-secondary"
              />
            ) : (
              <span className="text-financial text-brand-cream/60">—</span>
            )}
          </div>

          {result.hasSelection && result.marginPercent !== null && (
            <MarginIndicator
              percent={result.marginPercent}
              className="[&_span:first-child]:text-brand-cream [&_span:last-child]:!text-brand-secondary [&_.bg-feedback-warning]:!bg-brand-secondary"
            />
          )}

          {result.hasSelection && (
            <CostProfitBar
              costSen={result.totalCostSen}
              profitSen={Math.max(0, result.contributionSen)}
              className="[&_span]:!text-brand-cream/90"
            />
          )}

          <dl className="flex flex-col gap-2 text-small-text">
            {[
              { label: t('landing.demo.originalPrice'), value: result.originalPriceSen },
              { label: t('landing.demo.totalCost'), value: result.totalCostSen },
              { label: t('landing.demo.breakEven'), value: result.breakEvenSen },
  ...(result.targetPriceSen !== null
                ? [{ label: t('landing.demo.targetPrice'), value: result.targetPriceSen }]
                : []),
              {
                label: result.savingsSen >= 0 ? t('landing.demo.savings') : t('landing.demo.savingsNegative'),
                value: result.savingsSen,
              },
            ].map((row) => (
              <div key={row.label} className="flex justify-between gap-4 border-t border-white/10 pt-2">
                <dt className="text-brand-cream/70">{row.label}</dt>
                <dd className="font-bold tabular-nums text-brand-cream" data-financial>
                  {row.value < 0 ? '−' : ''}RM {Math.abs(row.value) / 100 < 0.005 ? '0.00' : (Math.abs(row.value) / 100).toFixed(2)}
                </dd>
              </div>
            ))}
          </dl>

          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-[var(--radius-card-sm)] p-3.5 text-small-text font-semibold ${STATUS_META[result.status].tone}`}
          >
            <StatusIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span>{t(`landing.demo.status.${STATUS_META[result.status].key}`)}</span>
          </div>

          <p className="text-caption leading-relaxed text-brand-cream/60">
            {t('landing.demo.disclaimer')}
          </p>
        </Card>
      </div>
    </section>
  );
}
