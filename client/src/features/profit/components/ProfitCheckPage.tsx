import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bookmark, Calculator, ChevronDown, ChevronUp, Image } from 'lucide-react';
import { useDraftStatus, usePromotionBuilderDraft } from '@/features/builder/hooks/useBuilderDraftStore';
import { useProfitEvaluation } from '../hooks/useProfitEvaluation';
import { ProfitResultPanel, TracePanel } from './ProfitResultPanel';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingSpinner, ErrorState } from '@/components/feedback';
import { formatMoney } from '@/utils/money';
import type { EvaluateRequestPayload } from '../services/profit.service';
import { purchasedQuantities } from '@/features/builder/utils/purchased-quantities';
import { profitService } from '../services/profit.service';
import type { SimulationResult } from '../types/profit.types';
import { parseMoneySen } from '@/utils/money';
import { SavePromotionDialog } from '@/features/saved-promotions/SavePromotionDialog';
import { buildSavedPromotionInput, type EvaluationContext } from '@/features/saved-promotions/saved-promotions.service';
import { setBuilderPosterSource } from '@/features/posters/poster.service';

/**
 * /app/profit-check — financial validation of the Step 08 campaign draft.
 * All results come from the shared local engine; changing scenario inputs marks
 * previous results as outdated.
 */
export default function ProfitCheckPage(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const draft = usePromotionBuilderDraft();
  const draftStatus = useDraftStatus();
  const evaluation = useProfitEvaluation();
  const previousInput = useRef('');
  const [baselineCount, setBaselineCount] = useState('50');
  const [transactionCount, setTransactionCount] = useState('10');
  const [campaignFixed, setCampaignFixed] = useState('0');
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);
  const [simulationError, setSimulationError] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState('');
  const [selectedTier, setSelectedTier] = useState('');
  const [acceptedAddOns, setAcceptedAddOns] = useState<string[]>([]);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState<Record<string, boolean>>({});
  const [saveOpen, setSaveOpen] = useState(false);

  const evaluatedBlocks = useMemo(() => draft.combinationMode === 'combined' || draft.blocks.length === 1
    ? draft.blocks
    : draft.blocks.filter((block) => block.blockId === selectedOffer), [draft.blocks, draft.combinationMode, selectedOffer]);
  const tierLabels = useMemo(() => evaluatedBlocks.flatMap((block) => Object.values(block.values).flatMap((value) => value.type === 'package_tiers' ? value.tiers.map((tier) => tier.label) : [])), [evaluatedBlocks]);
  const scenarioQuantities = useMemo(() => purchasedQuantities(evaluatedBlocks, selectedTier), [evaluatedBlocks, selectedTier]);

  const payload: EvaluateRequestPayload | null = useMemo(() => {
    if (evaluatedBlocks.length === 0 || !draft.name || !draft.goal) return null;
    return {
      campaignName: draft.name,
      combinationMode: draft.combinationMode,
      promotionBlocks: evaluatedBlocks.map((b) => ({
        blockId: b.blockId,
        promotionId: b.promotionId,
        values: b.values as Record<string, unknown>,
      })),
      scenario: {
        purchasedQuantities: scenarioQuantities,
        transactionAt: new Date().toISOString(),
        selectedOfferBlockId: draft.combinationMode === 'alternative' ? evaluatedBlocks[0]?.blockId : undefined,
        selectedTier: selectedTier || undefined,
        acceptedAddOns,
        eligibilityConfirmed,
      },
      additionalCosts: {},
      targetMarginBps: 2500,
      baselineTransactionCount: Number(baselineCount) > 0 ? Number(baselineCount) : undefined,
    };
  }, [evaluatedBlocks, draft.name, draft.goal, draft.combinationMode, scenarioQuantities, baselineCount, selectedTier, acceptedAddOns, eligibilityConfirmed]);

  const inputSignature = JSON.stringify(payload);
  useEffect(() => {
    if (previousInput.current && previousInput.current !== inputSignature) evaluation.markOutdated();
    previousInput.current = inputSignature;
  }, [inputSignature, evaluation]);

  const runCalculation = () => {
    if (payload) {
      setSimulation(null);
      evaluation.calculate(payload, { debounceMs: 0 });
    }
  };

  const runSimulation = () => {
    if (!payload) return;
    setSimulationError(false);
    try {
      const count = Number(transactionCount);
      if (!Number.isSafeInteger(count) || count < 1 || count > 100000) throw new Error('INVALID_QUANTITY');
      void profitService.simulate({ ...payload, additionalCosts: { ...payload.additionalCosts, campaignFixedExpenditureSen: parseMoneySen(campaignFixed) }, simulationInputs: { transactionCount: count } })
        .then(setSimulation).catch(() => setSimulationError(true));
    } catch { setSimulationError(true); }
  };

  const evaluationContext: EvaluationContext | null = evaluation.status === 'calculated' && evaluation.data && payload ? {
    scenario: {
      evaluatedBlockIds: evaluatedBlocks.map((block) => block.blockId), purchasedQuantities: scenarioQuantities,
      selectedOfferBlockId: payload.scenario.selectedOfferBlockId, selectedTier: selectedTier || undefined, acceptedAddOns, eligibilityConfirmed,
    },
    targetMarginBps: payload.targetMarginBps, baselineTransactionCount: payload.baselineTransactionCount ?? null, result: evaluation.data.result,
  } : null;

  const createPoster = () => {
    if (!evaluationContext) return;
    const now = new Date().toISOString();
    const base = buildSavedPromotionInput(draft, evaluationContext, draft.blocks[0]?.datasetVersion ?? 'unknown');
    setBuilderPosterSource({ ...base, id: crypto.randomUUID(), schemaVersion: 1, campaignName: draft.name, campaignDescription: draft.description, campaignPeriod: draft.period, status: 'draft', createdAt: now, updatedAt: now });
    navigate('/app/poster?source=builder');
  };

  // Draft missing (refresh / direct navigation) — honest recovery state.
  if (draftStatus === 'invalid' || draft.blocks.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t('profit.check.title')} description={t('profit.check.description')} />
        <Card variant="cream-light" padding="lg" className="items-center gap-3 text-center">
          <p className="text-small-heading">{t(draftStatus === 'invalid' ? 'builder.localDraft.invalid' : 'profit.check.noDraftTitle')}</p>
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
      <Button variant="ghost" size="sm" onClick={() => navigate('/app/builder')} className="w-fit">
        <ArrowLeft aria-hidden />
        {t('profit.check.backToBuilder')}
      </Button>

      <PageHeader
        eyebrow={draft.name}
        title={t('profit.check.title')}
        description={t('profit.check.description')}
      />

      {/* Configuration summary */}
      <Card variant="cream-light" padding="md" className="gap-2">
        <div className="flex flex-wrap gap-2">
          {draft.blocks.map((block, i) => (
            <span
              key={block.blockId}
              className="rounded-[var(--radius-badge)] bg-brand-cream px-3 py-1 text-caption font-bold text-brand-navy tabular-nums"
            >
              {block.promotionId} · {t('profit.check.blockLabel', { index: i + 1 })}
            </span>
          ))}
        </div>
        <p className="text-small-text text-muted-foreground tabular-nums">
          {t('profit.check.productsInvolved')}: {Object.keys(scenarioQuantities).length} ·{' '}
          {t(`builder.combination.mode${draft.combinationMode === 'independent' ? 'Independent' : draft.combinationMode === 'combined' ? 'Combined' : 'Alternative'}`)}
        </p>
      </Card>

      {draft.combinationMode !== 'combined' && draft.blocks.length > 1 && <label className="flex max-w-sm flex-col gap-1.5 text-small-text font-semibold">{t('profit.localSimulation.chooseOffer')}
        <select value={selectedOffer} onChange={(event) => setSelectedOffer(event.target.value)} className="h-11 rounded-lg border border-border bg-card px-3"><option value="">{t('profit.localSimulation.selectOffer')}</option>{draft.blocks.map((block, index) => <option key={block.blockId} value={block.blockId}>{index + 1}. {block.promotionId}</option>)}</select>
      </label>}
      {tierLabels.length > 0 && <label className="flex max-w-sm flex-col gap-1.5 text-small-text font-semibold">{t('profit.localSimulation.chooseTier')}<select value={selectedTier} onChange={(event) => setSelectedTier(event.target.value)} className="h-11 rounded-lg border border-border bg-card px-3"><option value="">{t('profit.localSimulation.selectTier')}</option>{tierLabels.map((label) => <option key={label} value={label}>{label}</option>)}</select></label>}
      {evaluatedBlocks.filter((block) => ['P05', 'P22', 'P23'].includes(block.promotionId)).map((block) => <label key={block.blockId} className="flex items-center gap-2 text-small-text"><input type="checkbox" checked={acceptedAddOns.includes(block.blockId)} onChange={(event) => setAcceptedAddOns((current) => event.target.checked ? [...current, block.blockId] : current.filter((id) => id !== block.blockId))} />{t('profit.localSimulation.acceptAddOn', { id: block.promotionId })}</label>)}
      {evaluatedBlocks.filter((block) => Object.values(block.values).some((value) => value.type === 'customer_group' && value.group)).map((block) => <label key={block.blockId} className="flex items-center gap-2 text-small-text"><input type="checkbox" checked={eligibilityConfirmed[block.blockId] ?? false} onChange={(event) => setEligibilityConfirmed((current) => ({ ...current, [block.blockId]: event.target.checked }))} />{t('profit.localSimulation.confirmEligibility', { id: block.promotionId })}</label>)}

      {/* Baseline control + calculate */}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-small-heading">{t('profit.check.baselineLabel')}</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={baselineCount}
            onChange={(e) => setBaselineCount(e.target.value)}
            className="h-12 w-32 rounded-[var(--radius-input)] border border-input bg-brand-cream-light px-4 text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <Button variant="primary" size="lg" onClick={runCalculation} disabled={!payload}>
          <Calculator aria-hidden />
          {t('profit.check.calculate')}
        </Button>
      </div>

      {evaluation.status === 'calculating' && <LoadingSpinner label={t('profit.calculating')} />}
      {evaluation.status === 'error' && (
        <ErrorState title={t('profit.error')} description={t(`profit.localErrors.${evaluation.error}`, { defaultValue: t('common.retryHint') })} onRetry={runCalculation} />
      )}
      {evaluation.status === 'outdated' && (
        <p className="text-small-text font-semibold text-feedback-warning" role="status">
          {t(evaluation.outdatedReason === 'product' ? 'profit.localSimulation.productChanged' : 'profit.outdated')}
        </p>
      )}

      {evaluation.status === 'calculated' && evaluation.data && (
        <ProfitResultPanel result={evaluation.data.result} volume={evaluation.data.volumeCompensation} />
      )}

      {evaluation.status === 'calculated' && evaluation.data && (
        <div>
          <Button variant="ghost" size="sm" onClick={() => setTraceOpen((o) => !o)} aria-expanded={traceOpen}>
            {t('profit.trace.toggle')}
            {traceOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          </Button>
          {traceOpen && <TracePanel result={evaluation.data.result} />}
        </div>
      )}

      {evaluation.status === 'calculated' && evaluation.data?.result.status === 'calculated' && <Card variant="cream-light" padding="md" className="gap-3">
        <p className="text-small-heading">{t('profit.localSimulation.title')}</p>
        <p className="text-small-text text-muted-foreground">{t('profit.localSimulation.hint')}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-small-text font-semibold">{t('profit.localSimulation.transactions')}<input type="number" min={1} max={100000} value={transactionCount} onChange={(event) => { setTransactionCount(event.target.value); setSimulation(null); }} className="h-11 w-28 rounded-lg border border-border bg-card px-3" /></label>
          <label className="flex flex-col gap-1 text-small-text font-semibold">{t('profit.localSimulation.fixedCost')}<input type="text" inputMode="decimal" value={campaignFixed} onChange={(event) => { setCampaignFixed(event.target.value); setSimulation(null); }} className="h-11 w-32 rounded-lg border border-border bg-card px-3" /></label>
          <Button variant="outline" onClick={runSimulation}>{t('profit.localSimulation.calculate')}</Button>
        </div>
        {simulationError && <p role="alert" className="text-feedback-error">{t('profit.localSimulation.error')}</p>}
        {simulation && <dl className="grid grid-cols-2 gap-2 text-small-text sm:grid-cols-3">
          {([['revenue', simulation.scenarioRevenueSen], ['cost', simulation.scenarioVariableCostSen], ['contribution', simulation.totalContributionSen], ['afterCost', simulation.contributionAfterCampaignExpenditureSen]] as const).map(([key, amount]) => <div key={key}><dt>{t(`profit.localSimulation.${key}`)}</dt><dd className="font-bold tabular-nums">{formatMoney(amount ?? 0)}</dd></div>)}
        </dl>}
      </Card>}

      <div className="flex flex-wrap gap-3">
        <Button variant="primary" size="lg" onClick={() => setSaveOpen(true)} disabled={!evaluationContext}>
          <Bookmark aria-hidden />{t('saved.actions.savePromotion')}
        </Button>
        <Button variant="brand" size="lg" onClick={createPoster} disabled={evaluationContext?.result.status !== 'calculated'}>
          <Image aria-hidden />{t('saved.actions.createPoster')}
        </Button>
        <Button asChild variant="navy" size="lg">
          <a href="/app/compare">{t('profit.check.compareAction')}</a>
        </Button>
      </div>
      <SavePromotionDialog open={saveOpen} onOpenChange={setSaveOpen} draft={draft} evaluation={evaluationContext} />
    </div>
  );
}

