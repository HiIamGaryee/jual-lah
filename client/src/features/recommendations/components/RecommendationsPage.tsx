import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BUSINESS_CATEGORY_IDS, SALES_GOAL_IDS, type BusinessCategoryId, type SalesGoalId } from '@jual-lah/shared';
import type { RecommendationCandidate, RecommendationOutput, RecommendationContext } from '@jual-lah/shared/intelligence';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import type { Product } from '@/features/products/types/product.types';
import { builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import { recommendationService } from '../services/recommendation.service';
import { PromptPreview } from './PromptPreview';
import { AIRecommendationPanel, type AcceptedCopy } from './AIRecommendationPanel';
import { builderOrigin } from '@/features/saved-promotions/saved-promotions.service';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { parseMoneySen, formatMoney } from '@/utils/money';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

const goalLabels = ['goalSellMore','goalAov','goalAttract','goalClearStock','goalProfit','goalRepeat'] as const;
function parseBps(value: string): number | null {
  if (!value.trim()) return null;
  if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)) throw new Error('INVALID_MARGIN');
  const [whole, fraction = ''] = value.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (result > 9900) throw new Error('INVALID_MARGIN');
  return result;
}

export default function RecommendationsPage(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const acceptedCopy = useRef<AcceptedCopy | null>(null);
  const [params] = useSearchParams();
  const workspace = useWorkspaceStore((state) => state.workspace);
  const locale = useUiStore((state) => state.locale);
  const queryGoal = params.get('goal');
  const initialGoal = SALES_GOAL_IDS.find((goal) => goal === queryGoal) ?? workspace.primarySalesGoal ?? '';
  const [goal, setGoal] = useState<SalesGoalId | ''>(initialGoal);
  const [businessType, setBusinessType] = useState<BusinessCategoryId | null>(workspace.businessType);
  const [products, setProducts] = useState<Product[]>([]);
  const [productError, setProductError] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [margin, setMargin] = useState('');
  const [budget, setBudget] = useState('');
  const [quantityLimit, setQuantityLimit] = useState('');
  const [allowFree, setAllowFree] = useState(false);
  const [allowStack, setAllowStack] = useState(false);
  const [confirmedPair, setConfirmedPair] = useState(false);
  const [result, setResult] = useState<RecommendationOutput | null>(null);
  const [definitions, setDefinitions] = useState<Map<string, { name: { ms: string; en: string; zh: string } }>>(new Map());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [incoming, setIncoming] = useState<RecommendationCandidate | null>(null);
  const selectedProducts = useMemo(() => products.filter((item) => selectedIds.includes(item.id)), [products, selectedIds]);

  useEffect(() => {
    const refresh = () => {
      try { setProducts(localProductsRepository.getActiveProducts()); setProductError(false); }
      catch { setProductError(true); }
      setResult(null);
    };
    refresh();
    window.addEventListener('jual-lah:products-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('jual-lah:products-changed', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  useEffect(() => { void fetchPromotionLibrary().then((library) => setDefinitions(new Map(library.promotions.map((item) => [item.id, item])))).catch(() => undefined); }, []);
  useEffect(() => { if (queryGoal && SALES_GOAL_IDS.some((item) => item === queryGoal)) setGoal(queryGoal as SalesGoalId); }, [queryGoal]);
  const invalidate = () => { setResult(null); setError(''); };
  const select = (id: string) => { setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); invalidate(); };
  const generate = async () => {
    setBusy(true); setError(''); setResult(null);
    try {
      if (!goal) throw new Error('SALES_GOAL_REQUIRED');
      const targetMarginBps = parseBps(margin);
      const maximumPromotionBudgetSen = budget.trim() ? parseMoneySen(budget) : null;
      if (quantityLimit.trim() && !/^[1-9]\d{0,5}$/.test(quantityLimit.trim())) throw new Error('INVALID_QUANTITY_LIMIT');
      const context: RecommendationContext = {
        workspaceId: workspace.workspaceId, businessType, primarySalesGoal: goal, selectedProductIds: selectedIds,
        targetMarginBps, minimumContributionSen: null, maximumDiscountBps: null, maximumPromotionBudgetSen,
        promotionQuantityLimit: quantityLimit.trim() ? Number(quantityLimit.trim()) : null,
        allowFreeProducts: allowFree, allowBelowCostOffers: false, allowDeferredRewards: false, allowPromotionStacking: allowStack,
        complementaryProductGroups: confirmedPair && selectedIds.length >= 2 ? [selectedIds.slice(0, 2)] : [],
        customerTrackingAvailable: null, genuineTimeLimitConfirmed: null, genuineReferencePriceConfirmed: null,
        additionalVariableCostsSen: 0, preferredLanguage: locale,
      };
      setResult(await recommendationService.generate(context));
    } catch { setError(t('recommendations.loadError')); }
    finally { setBusy(false); }
  };
  const transfer = async (candidate: RecommendationCandidate, mode: 'add' | 'replace') => {
    try {
      if (!result) throw new Error('RECOMMENDATION_OUTDATED');
      await recommendationService.transferToBuilder(candidate, mode, result.merchantContext);
      const copy = acceptedCopy.current;
      builderOrigin.set({ savedPromotionId: null, source: copy ? 'ai_assisted' : 'rule_based', marketingCopy: copy?.marketingCopy ?? null, productIds: candidate.productIds, psychologyIds: copy?.psychologyIds ?? [], referenceIds: copy?.referenceIds ?? [] });
      setIncoming(null); navigate('/app/builder');
    } catch { setIncoming(null); setError(t('recommendations.transferError')); }
  };
  const chooseCandidate = (candidate: RecommendationCandidate, copy: AcceptedCopy | null = null) => {
    acceptedCopy.current = copy;
    if (builderDraftStore.get().blocks.length) setIncoming(candidate);
    else void transfer(candidate, 'replace');
  };
  const name = (candidate: RecommendationCandidate) => candidate.promotionIds.map((id) => definitions.get(id)?.name[locale] ?? id).join(' + ');
  const explain = (reason: string) => t(`recommendations.reasons.${reason}`, { defaultValue: reason.replaceAll('_', ' ') });

  return <div className="flex flex-col gap-5 pb-8">
    <PageHeader title={t('recommendations.title')} description={t('recommendations.description')} />
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      <Card variant="cream-light" padding="lg" className="h-fit gap-4">
        <h2 className="text-section-heading">{t('recommendations.contextTitle')}</h2>
        <div className="flex flex-col gap-2 text-small-text font-semibold"><span id="recommendation-business-label">{t('recommendations.businessType')}</span><Select value={businessType ?? 'unknown'} onValueChange={(value) => { setBusinessType(value === 'unknown' ? null : value as BusinessCategoryId); invalidate(); }}><SelectTrigger aria-labelledby="recommendation-business-label"><SelectValue /></SelectTrigger><SelectContent side="bottom" sideOffset={8} collisionPadding={8}><SelectItem value="unknown">{t('recommendations.unknown')}</SelectItem>{BUSINESS_CATEGORY_IDS.map((id) => <SelectItem key={id} value={id}>{t(`categories.${id}`)}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex flex-col gap-2 text-small-text font-semibold"><span id="recommendation-goal-label">{t('recommendations.salesGoal')}</span><Select value={goal || 'choose'} onValueChange={(value) => { setGoal(value === 'choose' ? '' : value as SalesGoalId); invalidate(); }}><SelectTrigger aria-labelledby="recommendation-goal-label"><SelectValue /></SelectTrigger><SelectContent side="bottom" sideOffset={8} collisionPadding={8}><SelectItem value="choose">{t('recommendations.chooseGoal')}</SelectItem>{SALES_GOAL_IDS.map((id, index) => <SelectItem key={id} value={id}>{t(`promotions.goals.${goalLabels[index]}`)}</SelectItem>)}</SelectContent></Select></div>
        <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-small-text font-semibold">{t('recommendations.products')}</legend>
          {productError ? <p role="alert" className="text-small-text text-feedback-error">{t('recommendations.productError')}</p> : products.length === 0 ? <p className="text-small-text">{t('recommendations.noProducts')} <Link className="text-accent underline" to="/app/products">{t('recommendations.addProduct')}</Link></p> : products.map((product) => <label key={product.id} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-card-sm)] bg-card px-3 text-small-text"><input type="checkbox" checked={selectedIds.includes(product.id)} onChange={() => select(product.id)} className="size-4 accent-brand-primary" /><span className="min-w-0 flex-1 truncate">{product.name}</span><span className="text-caption">{formatMoney(product.sellingPriceSen)}</span></label>)}
        </fieldset>
        <label className="flex flex-col gap-1.5 text-small-text font-semibold">{t('recommendations.targetMargin')}<Input inputMode="decimal" value={margin} onChange={(event) => { setMargin(event.target.value); invalidate(); }} placeholder="30.00" /></label>
        <label className="flex flex-col gap-1.5 text-small-text font-semibold">{t('recommendations.budget')}<Input inputMode="decimal" value={budget} onChange={(event) => { setBudget(event.target.value); invalidate(); }} placeholder="0.00" /></label>
        <details className="rounded-[var(--radius-card-sm)] bg-card p-3"><summary className="cursor-pointer text-small-text font-semibold">{t('recommendations.advanced')}</summary><div className="mt-3 flex flex-col gap-2 text-small-text">
          <label className="flex flex-col gap-1.5 font-semibold">{t('recommendations.quantityLimit')}<Input inputMode="numeric" value={quantityLimit} onChange={(event) => { setQuantityLimit(event.target.value); invalidate(); }} placeholder="100" /></label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={allowFree} onChange={(event) => { setAllowFree(event.target.checked); invalidate(); }} />{t('recommendations.allowFree')}</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={allowStack} onChange={(event) => { setAllowStack(event.target.checked); invalidate(); }} />{t('recommendations.allowStack')}</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirmedPair} disabled={selectedProducts.length < 2} onChange={(event) => { setConfirmedPair(event.target.checked); invalidate(); }} />{t('recommendations.confirmPair')}</label>
        </div></details>
        <Button onClick={() => void generate()} disabled={busy || productError || selectedIds.length === 0 || !goal} loading={busy}>{t('recommendations.find')}</Button>
        {error && <p role="alert" className="text-small-text text-feedback-error">{error}</p>}
      </Card>
      <div className="flex flex-col gap-4" aria-live="polite">
        {!result ? <Card variant="cream-light" padding="lg"><p className="text-small-text text-muted-foreground">{t('recommendations.startHint')}</p></Card> : <>
          <p className="text-small-text text-muted-foreground">{t('recommendations.ruleBasedNotice')}</p>
          {result.boundedSearch && <p role="status" className="text-small-text">{t('recommendations.bounded')}</p>}
          {result.candidates.length === 0 && <Card variant="cream-light" padding="lg"><h2 className="text-card-heading">{t('recommendations.emptyTitle')}</h2><p className="text-small-text">{t('recommendations.emptyHint')}</p></Card>}
          {result.candidates.map((candidate) => <Card key={candidate.id} variant="cream-light" padding="lg" className="gap-3">
            <div><p className="text-caption font-bold uppercase text-accent">{candidate.classification === 'recommended_candidate' ? t('recommendations.recommended') : t('recommendations.alternative')}</p><h2 className="text-card-heading">{name(candidate)}</h2><p className="text-small-text text-muted-foreground">{candidate.productIds.map((id) => products.find((product) => product.id === id)?.name ?? id).join(' + ')}</p></div>
            <div className="grid min-w-0 gap-2 rounded-[var(--radius-card-sm)] bg-brand-navy p-4 text-brand-cream sm:grid-cols-2 2xl:grid-cols-4"><div><p className="text-caption">{t('recommendations.revenue')}</p><strong>{candidate.financialResult?.revenueSen == null ? '—' : formatMoney(candidate.financialResult.revenueSen)}</strong></div><div><p className="text-caption">{t('recommendations.contribution')}</p><strong>{candidate.financialResult?.contributionSen == null ? '—' : formatMoney(candidate.financialResult.contributionSen)}</strong></div><div><p className="text-caption">{t('recommendations.margin')}</p><strong>{candidate.financialResult?.contributionMarginBps == null ? '—' : `${(candidate.financialResult.contributionMarginBps / 100).toFixed(2)}%`}</strong></div><div><p className="text-caption">{t('recommendations.savings')}</p><strong>{candidate.financialResult?.customerSavingsSen == null ? '—' : formatMoney(candidate.financialResult.customerSavingsSen)}</strong></div></div>
            <p className="text-small-text">{t('recommendations.score', { score: candidate.score?.score ?? 0, coverage: candidate.score?.coverage ?? 0 })}</p>
            {candidate.assumptions.map((assumption) => <p key={assumption} className="text-caption text-muted-foreground">{explain(assumption)}</p>)}
            {candidate.warnings.map((warning) => <p key={warning} role="status" className="text-caption text-feedback-warning">{explain(warning.toLowerCase())}</p>)}
            <details className="text-small-text"><summary className="cursor-pointer font-semibold">{t('recommendations.why')}</summary><div className="mt-2 flex flex-col gap-1">{candidate.score && Object.entries(candidate.score.dimensions).map(([dimension, value]) => <p key={dimension}>{t(`recommendations.dimensions.${dimension}`)}: {value.value == null ? t('recommendations.unavailable') : `${value.value}/100`}</p>)}<p>{t('recommendations.ruleTrace', { count: candidate.matchedRuleIds.length })}</p><p>{t('recommendations.evidenceNotice')}</p></div></details>
            <Button className="w-fit" onClick={() => chooseCandidate(candidate)}>{t('recommendations.use')}</Button>
          </Card>)}
          <details className="rounded-[var(--radius-card-sm)] bg-card p-4"><summary className="cursor-pointer text-small-heading">{t('recommendations.excludedTitle')} ({result.excluded.length})</summary><div className="mt-3 flex max-h-96 flex-col gap-2 overflow-auto">{result.excluded.slice(0, 30).map((candidate) => <div key={candidate.id} className="border-b border-border pb-2 text-small-text"><strong>{name(candidate)}</strong><p className="text-muted-foreground">{candidate.exclusionReasons.map(explain).join('; ')}</p></div>)}</div></details>
        </>}
      </div>
    </div>
    {result && <AIRecommendationPanel result={result} onUse={(candidate, copy) => chooseCandidate(candidate, copy)} />}
    {result && <details className="rounded-[var(--radius-card)] bg-brand-navy text-brand-cream"><summary className="min-h-11 cursor-pointer px-5 py-4 text-small-heading">{t('promptPreview.title')}</summary><div className="px-2 pb-2"><PromptPreview result={result} /></div></details>}
    <Dialog open={incoming !== null} onOpenChange={(open) => { if (!open) setIncoming(null); }}><DialogContent><DialogHeader><DialogTitle>{t('recommendations.draftChoiceTitle')}</DialogTitle><DialogDescription>{t('recommendations.draftChoiceHint')}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setIncoming(null)}>{t('common.cancel')}</Button><Button variant="outline" onClick={() => { if (incoming) void transfer(incoming, 'add'); }}>{t('recommendations.addToDraft')}</Button><Button onClick={() => { if (incoming) void transfer(incoming, 'replace'); }}>{t('recommendations.replaceDraft')}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
