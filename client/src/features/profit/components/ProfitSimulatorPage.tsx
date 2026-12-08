import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import { productsService } from '@/features/products/services/products.service';
import { useProfitEvaluation } from '../hooks/useProfitEvaluation';
import { ProfitResultPanel, TracePanel } from './ProfitResultPanel';
import { ProductSelector } from '@/features/builder/components/ProductSelector';
import { QuantityField, CurrencyField, PercentageField } from '@/components/forms/fields';
import { PageHeader } from '@/components/navigation/headers';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner, ErrorState } from '@/components/feedback';
import { formatMoney } from '@/utils/money';
import type { Product } from '@/features/products/types/product.types';
import { useEffect } from 'react';
import type { SimulateSimplePayload } from '../services/profit.service';
import { profitService } from '../services/profit.service';
import { parseMoneySen } from '@/utils/money';
import { Link } from 'react-router-dom';

/**
 * /app/profit — standalone Profit Simulator.
 * Simple workflow: products + quantities + proposed price + optional costs +
 * target margin → local engine result. Uses the same authoritative engine
 * as profit-check.
 */
export default function ProfitSimulatorPage(): JSX.Element {
  const { t } = useTranslation('common');
  const evaluation = useProfitEvaluation();
  const previousInput = useRef('');

  const [products, setProducts] = useState<Product[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [proposedPrice, setProposedPrice] = useState('');
  const [packaging, setPackaging] = useState('0');
  const [delivery, setDelivery] = useState('0');
  const [otherCost, setOtherCost] = useState('0');
  const [targetMargin, setTargetMargin] = useState(25);
  const [baseline, setBaseline] = useState('50');

  const inputSignature = JSON.stringify({ selected, quantities, proposedPrice, packaging, delivery, otherCost, targetMargin, baseline });
  useEffect(() => {
    if (previousInput.current && previousInput.current !== inputSignature) evaluation.markOutdated();
    previousInput.current = inputSignature;
  }, [inputSignature, evaluation]);

  useEffect(() => {
    let cancelled = false;
    productsService
      .getActiveProducts()
      .then((result) => {
        if (!cancelled) setProducts(result);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalNormal = useMemo(() => {
    if (!products) return 0;
    return selected.reduce((sum, id) => {
      const product = products.find((p) => p.id === id);
      return sum + (product?.sellingPriceSen ?? 0) * (quantities[id] ?? 1);
    }, 0);
  }, [products, selected, quantities]);

  const runCalculation = () => {
    if (selected.length === 0 || proposedPrice.trim() === '') return;
    try {
      const payload: SimulateSimplePayload = {
        products: selected.map((id) => ({ productId: id, quantity: quantities[id] ?? 1 })),
        proposedPriceSen: parseMoneySen(proposedPrice),
        additionalCosts: { packagingSen: parseMoneySen(packaging), deliverySen: parseMoneySen(delivery), otherSen: parseMoneySen(otherCost) },
        targetMarginBps: targetMargin * 100,
        baselineTransactionCount: Number(baseline) > 0 ? Number(baseline) : undefined,
      };
      void profitServiceSimulateSimple(payload);
    } catch (error) { evaluation.setCalculationError(error instanceof Error ? error.message : 'INVALID_INPUT'); }
  };

  const profitServiceSimulateSimple = (payload: SimulateSimplePayload) => {
    profitService.simulateSimple(payload).then((result) => {
      evaluation.setManualResult(result);
    }).catch((error: unknown) => evaluation.setCalculationError(error instanceof Error ? error.message : 'CALCULATION_FAILED'));
  };

  if (products === null) {
    return <LoadingSpinner label={t('common.loading')} />;
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t('profit.simulator.title')} description={t('profit.simulator.description')} />
        <Card variant="cream-light" padding="lg" className="items-center gap-2 text-center">
          <p className="text-small-heading">{t('builder.products.empty')}</p>
          <Button asChild variant="brand" size="lg">
            <Link to="/app/products"><Plus aria-hidden />{t('builder.products.addProduct')}</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={t('profit.simulator.eyebrow')}
        title={t('profit.simulator.title')}
        description={t('profit.simulator.description')}
      />

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-4">
          <Card variant="cream-light" padding="lg">
            <CardContent className="gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-small-heading">{t('profit.simulator.products')}</span>
                <ProductSelector mode="multi" value={selected} onChange={setSelected} />
              </div>

              {selected.map((id) => (
                <div key={id} className="flex items-center justify-between rounded-[var(--radius-card-sm)] bg-card p-3">
                  <span className="text-small-text font-semibold">
                    {products.find((p) => p.id === id)?.name}
                  </span>
                  <div className="w-[150px]">
                    <QuantityField
                      label={t('builder.fields.quantity')}
                      value={quantities[id] ?? 1}
                      onChangeValue={(q) => setQuantities((prev) => ({ ...prev, [id]: q }))}
                      min={1}
                      max={99}
                    />
                  </div>
                  <Button
                    variant="ghost" size="icon-sm"
                    aria-label={t('builder.blocks.remove', { name: products.find((p) => p.id === id)?.name ?? '' })}
                    onClick={() => setSelected((prev) => prev.filter((pid) => pid !== id))}
                    className="text-feedback-error"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              ))}

              {selected.length > 0 && (
                <p className="text-small-text text-muted-foreground tabular-nums" data-financial>
                  {t('profit.simulator.normalTotal')}: {formatMoney(totalNormal)}
                </p>
              )}

              <CurrencyField
                label={t('profit.simulator.proposedPrice')}
                value={proposedPrice}
                onChangeValue={setProposedPrice}
                hint={t('profit.simulator.priceHint')}
              />
              <PercentageField
                label={t('profit.simulator.targetMargin')}
                value={targetMargin}
                onChangeValue={setTargetMargin}
                min={0}
                max={99}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <CurrencyField label={t('profit.localSimulation.packaging')} value={packaging} onChangeValue={setPackaging} />
                <CurrencyField label={t('profit.localSimulation.delivery')} value={delivery} onChangeValue={setDelivery} />
                <CurrencyField label={t('profit.localSimulation.otherCost')} value={otherCost} onChangeValue={setOtherCost} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="sim-baseline" className="text-small-heading">{t('profit.check.baselineLabel')}</label>
                <input
                  id="sim-baseline"
                  type="number"
                  min={1}
                  max={100000}
                  value={baseline}
                  onChange={(e) => setBaseline(e.target.value)}
                  className="h-12 w-32 rounded-[var(--radius-input)] border border-input bg-brand-cream-light px-4 text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <Button variant="primary" size="lg" onClick={runCalculation} disabled={selected.length === 0 || proposedPrice.trim() === ''}>
                <Calculator aria-hidden />
                {t('profit.simulator.calculate')}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          {evaluation.status === 'calculating' && <LoadingSpinner label={t('profit.calculating')} />}
          {evaluation.status === 'error' && (
            <ErrorState title={t('profit.error')} description={t(`profit.localErrors.${evaluation.error}`, { defaultValue: t('common.retryHint') })} onRetry={runCalculation} />
          )}
          {evaluation.status === 'outdated' && <p role="status" className="text-small-text text-feedback-warning">{t(evaluation.outdatedReason === 'product' ? 'profit.localSimulation.productChanged' : 'profit.outdated')}</p>}
          {evaluation.status === 'calculated' && evaluation.data && (
            <>
              <ProfitResultPanel result={evaluation.data.result} volume={evaluation.data.volumeCompensation} />
              <TracePanel result={evaluation.data.result} />
            </>
          )}
          {evaluation.status === 'idle' && (
            <Card variant="cream-light" padding="lg" className="items-center text-center">
              <p className="text-small-text text-muted-foreground">{t('profit.simulator.idleHint')}</p>
            </Card>
          )}
        </div>
      </div>

    </div>
  );
}
