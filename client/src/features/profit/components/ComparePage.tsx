import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Plus, Trash2, Award, Percent, Wallet, BadgePercent, Target } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useDraftStatus, usePromotionBuilderDraft } from '@/features/builder/hooks/useBuilderDraftStore';
import { profitService } from '../services/profit.service';
import type { EvaluateRequestPayload } from '../services/profit.service';
import { purchasedQuantities } from '@/features/builder/utils/purchased-quantities';
import type { ComparisonResult, ComparisonScenarioResult } from '../types/profit.types';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CurrencyField } from '@/components/forms/fields';
import { LoadingSpinner, ErrorState, CardSkeleton } from '@/components/feedback';
import { formatMoney } from '@/utils/money';
import { StatusBadge } from './ProfitResultPanel';
import { cn } from '@/lib/utils';
import { parseMoneySen } from '@/utils/money';
import { subscribeProducts } from '@/features/products/repositories/local-products.repository';
import { useEffect } from 'react';

const MAX_SCENARIOS = 4;

interface LocalScenario {
  id: string;
  label: string;
  /** Price adjustment vs the base draft (sen). */
  priceSen: string;
}

/**
 * /app/compare — Banding Promo. Compares up to 4 price scenarios of the
 * current campaign draft through the same local engine. Descriptive
 * indicators only — never a universal "best".
 */
export default function ComparePage(): JSX.Element {
  const { t } = useTranslation('common');
  const draft = usePromotionBuilderDraft();
  const draftStatus = useDraftStatus();
  const [scenarios, setScenarios] = useState<LocalScenario[]>([
    { id: 's1', label: t('profit.compare.scenarioLabel', { index: 1 }), priceSen: '' },
  ]);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [status, setStatus] = useState<'idle' | 'calculating' | 'error'>('idle');
  const [selectedOffer, setSelectedOffer] = useState('');
  const [selectedTier, setSelectedTier] = useState('');

  const hasDraft = draft.blocks.length > 0 && draft.goal !== null;
  useEffect(() => subscribeProducts(() => setResult(null)), []);
  const evaluatedBlocks = useMemo(() => draft.combinationMode === 'combined' || draft.blocks.length === 1
    ? draft.blocks : draft.blocks.filter((block) => block.blockId === selectedOffer), [draft.blocks, draft.combinationMode, selectedOffer]);
  const tierLabels = useMemo(() => evaluatedBlocks.flatMap((block) => Object.values(block.values).flatMap((value) => value.type === 'package_tiers' ? value.tiers.map((tier) => tier.label) : [])), [evaluatedBlocks]);

  const basePayload = useMemo((): EvaluateRequestPayload | null => {
    if (!hasDraft || evaluatedBlocks.length === 0) return null;
    const quantities = purchasedQuantities(evaluatedBlocks, selectedTier);
    return {
      campaignName: draft.name,
      combinationMode: draft.combinationMode,
      promotionBlocks: evaluatedBlocks.map((b) => ({
        blockId: b.blockId,
        promotionId: b.promotionId,
        values: b.values as Record<string, unknown>,
      })),
      scenario: { purchasedQuantities: quantities, transactionAt: new Date().toISOString(), selectedOfferBlockId: draft.combinationMode === 'alternative' ? evaluatedBlocks[0]?.blockId : undefined, selectedTier: selectedTier || undefined },
      additionalCosts: {},
      targetMarginBps: 2500,
    };
  }, [draft.name, draft.combinationMode, evaluatedBlocks, hasDraft, selectedTier]);

  const runCompare = () => {
    if (!basePayload) return;
    setStatus('calculating');
    try {
      const requests = scenarios.map((s) => ({
          scenarioId: s.id,
          label: s.label,
          request: {
            ...basePayload,
            promotionBlocks: basePayload.promotionBlocks.map((block) =>
              block.promotionId === 'P01' && s.priceSen.trim() !== ''
                ? {
                    ...block,
                    values: {
                      ...block.values,
                      bundlePriceSen: {
                        type: 'currency_sen',
                        sen: parseMoneySen(s.priceSen),
                      },
                    },
                  }
                : block,
            ),
          },
        }));
      profitService.compare(requests)
      .then((comparison) => {
        setResult(comparison);
        setStatus('idle');
      })
      .catch(() => setStatus('error'));
    } catch { setStatus('error'); }
  };

  const addScenario = () => {
    if (scenarios.length >= MAX_SCENARIOS) return;
    setResult(null);
    setScenarios((prev) => [
      ...prev,
      { id: `s${prev.length + 1}`, label: t('profit.compare.scenarioLabel', { index: prev.length + 1 }), priceSen: '' },
    ]);
  };

  const removeScenario = (id: string) => {
    setResult(null);
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const duplicateScenario = (id: string) => {
    if (scenarios.length >= MAX_SCENARIOS) return;
    const source = scenarios.find((s) => s.id === id);
    if (!source) return;
    setResult(null);
    setScenarios((prev) => [
      ...prev,
      { id: `s${prev.length + 1}`, label: `${source.label} ${t('profit.compare.copy')}`, priceSen: source.priceSen },
    ]);
  };

  if (!hasDraft || draftStatus === 'invalid') {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t('profit.compare.title')} description={t('profit.compare.description')} />
        <Card variant="cream-light" padding="lg" className="items-center gap-2 text-center">
          <p className="text-small-heading">{t(draftStatus === 'invalid' ? 'builder.localDraft.invalid' : 'profit.compare.noDraftTitle')}</p>
          <p className="text-small-text text-muted-foreground">{t(draftStatus === 'invalid' ? 'builder.localDraft.invalidHint' : 'profit.check.noDraftDesc')}</p>
          <Button asChild variant="brand" size="lg">
            <a href="/app/builder">{t('profit.check.backToBuilder')}</a>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={t('profit.compare.eyebrow')}
        title={t('profit.compare.title')}
        description={t('profit.compare.description')}
      />
      {draft.combinationMode !== 'combined' && draft.blocks.length > 1 && <label className="flex max-w-sm flex-col gap-1.5 text-small-text font-semibold">{t('profit.localSimulation.chooseOffer')}<select value={selectedOffer} onChange={(event) => { setSelectedOffer(event.target.value); setResult(null); }} className="h-11 rounded-lg border border-border bg-card px-3"><option value="">{t('profit.localSimulation.selectOffer')}</option>{draft.blocks.map((block, index) => <option key={block.blockId} value={block.blockId}>{index + 1}. {block.promotionId}</option>)}</select></label>}
      {tierLabels.length > 0 && <label className="flex max-w-sm flex-col gap-1.5 text-small-text font-semibold">{t('profit.localSimulation.chooseTier')}<select value={selectedTier} onChange={(event) => { setSelectedTier(event.target.value); setResult(null); }} className="h-11 rounded-lg border border-border bg-card px-3"><option value="">{t('profit.localSimulation.selectTier')}</option>{tierLabels.map((label) => <option key={label} value={label}>{label}</option>)}</select></label>}

      {/* Scenario configuration */}
      {scenarios.map((scenario) => (
        <Card key={scenario.id} variant="cream-light" padding="md" className="gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-small-heading">{scenario.label}</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon-sm" aria-label={t('profit.compare.duplicate')} onClick={() => duplicateScenario(scenario.id)} disabled={scenarios.length >= MAX_SCENARIOS}>
                <Copy aria-hidden />
              </Button>
              {scenarios.length > 1 && (
                <Button variant="ghost" size="icon-sm" aria-label={t('profit.compare.remove')} onClick={() => removeScenario(scenario.id)} className="text-feedback-error">
                  <Trash2 aria-hidden />
                </Button>
              )}
            </div>
          </div>
          <div className="max-w-xs">
            <CurrencyField
              label={t('profit.compare.bundlePrice')}
              value={scenario.priceSen}
              onChangeValue={(v) =>
                { setResult(null); setScenarios((prev) => prev.map((s) => (s.id === scenario.id ? { ...s, priceSen: v } : s))); }
              }
            />
          </div>
        </Card>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={addScenario} disabled={scenarios.length >= MAX_SCENARIOS}>
          <Plus aria-hidden />
          {t('profit.compare.addScenario')}
        </Button>
        <Button variant="primary" size="lg" onClick={runCompare} disabled={scenarios.length < 2 || !basePayload}>
          {t('profit.compare.run')}
        </Button>
      </div>

      {status === 'calculating' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CardSkeleton /><CardSkeleton />
        </div>
      )}
      {status === 'error' && <ErrorState title={t('profit.error')} description={t('common.retryHint')} onRetry={runCompare} />}

      {result && status === 'idle' && (
        <>
          {result.differingContents && (
            <p className="text-small-text font-semibold text-feedback-warning" role="status">
              {t('profit.compare.differingContents')}
            </p>
          )}

          {/* Scenario cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {result.scenarios.map((scenarioResult) => (
              <ComparisonCard
                key={scenarioResult.scenarioId}
                scenario={scenarioResult}
                indicators={result.indicators}
              />
            ))}
          </div>

          {/* Contribution chart */}
          <Card variant="cream-light" padding="lg">
            <h2 className="mb-4 text-card-heading">{t('profit.compare.chartTitle')}</h2>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData(result.scenarios)}>
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => formatMoney(value)} />
                  <Legend />
                  <Bar dataKey="kos" name={t('profit.compare.cost')} fill="#00283D" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="untung" name={t('profit.compare.contribution')} fill="#EC6541" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      {status === 'idle' && !result && scenarios.length > 0 && (
        <p className="text-small-text text-muted-foreground">{t('profit.compare.idleHint')}</p>
      )}
    </div>
  );
}

function chartData(scenarios: ComparisonScenarioResult[]): Array<{ label: string; kos: number; untung: number }> {
  return scenarios.map((s) => ({
    label: s.label,
    kos: s.result.costBreakdown?.totalVariableCostSen ?? 0,
    untung: Math.max(0, s.result.contributionSen ?? 0),
  }));
}

function ComparisonCard({
  scenario,
  indicators,
}: {
  scenario: ComparisonScenarioResult;
  indicators: ComparisonResult['indicators'];
}): JSX.Element {
  const { t } = useTranslation('common');
  const r = scenario.result;
  const badges: Array<{ icon: React.ComponentType<{ className?: string }>; label: string }> = [];
  if (indicators.highestContributionScenarioId === scenario.scenarioId) {
    badges.push({ icon: Award, label: t('profit.compare.bestContribution') });
  }
  if (indicators.highestMarginScenarioId === scenario.scenarioId) {
    badges.push({ icon: Percent, label: t('profit.compare.bestMargin') });
  }
  if (indicators.lowestPaymentScenarioId === scenario.scenarioId) {
    badges.push({ icon: Wallet, label: t('profit.compare.lowestPayment') });
  }
  if (indicators.largestSavingsScenarioId === scenario.scenarioId) {
    badges.push({ icon: BadgePercent, label: t('profit.compare.mostSavings') });
  }
  if (indicators.meetsTargetMarginScenarioIds.includes(scenario.scenarioId)) {
    badges.push({ icon: Target, label: t('profit.compare.meetsTarget') });
  }

  return (
    <Card variant="cream-light" padding="md" className="gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-small-heading">{scenario.label}</h3>
        <StatusBadge status={r.status} />
      </div>
      <dl className="flex flex-col gap-1.5 text-small-text">
        <Row label={t('profit.result.revenue')} value={r.revenueSen} />
        <Row label={t('profit.breakdown.total')} value={r.costBreakdown?.totalVariableCostSen ?? null} />
        <Row label={t('profit.result.contribution')} value={r.contributionSen} strong />
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t('profit.result.margin')}</dt>
          <dd className="font-semibold tabular-nums">
            {r.contributionMarginBps === null ? '—' : `${(r.contributionMarginBps / 100).toFixed(2)}%`}
          </dd>
        </div>
        <Row label={t('profit.result.savings')} value={r.customerSavingsSen} />
        {scenario.volumeCompensation?.additionalTransactions !== null &&
          scenario.volumeCompensation?.additionalTransactions !== undefined && (
            <Row
              label={t('profit.compare.additionalTx')}
              value={scenario.volumeCompensation.additionalTransactions}
            />
          )}
      </dl>
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((badge) => {
            const BadgeIcon = badge.icon;
            return (
              <span
                key={badge.label}
                className="flex items-center gap-1 rounded-[var(--radius-badge)] bg-brand-cream px-2.5 py-1 text-caption font-bold text-brand-navy"
              >
                <BadgeIcon className="size-3.5" aria-hidden />
                {badge.label}
              </span>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: number | null; strong?: boolean }): JSX.Element {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('tabular-nums', strong && 'font-extrabold')} data-financial>
        {value === null ? '—' : formatMoney(value)}
      </dd>
    </div>
  );
}

void LoadingSpinner;
