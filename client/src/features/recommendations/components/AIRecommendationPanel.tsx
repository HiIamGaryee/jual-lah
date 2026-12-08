import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecommendationCandidate, RecommendationOutput } from '@jual-lah/shared/intelligence';
import type { AiGenerationResult } from '../services/ai.service';
import { aiService } from '../services/ai.service';
import { formatMoney } from '@/utils/money';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import type { MarketingCopy } from '@/features/saved-promotions/saved-promotion.schema';

export interface AcceptedCopy { marketingCopy: MarketingCopy; psychologyIds: string[]; referenceIds: string[] }

export function AIRecommendationPanel({ result, onUse }: { result: RecommendationOutput; onUse: (candidate: RecommendationCandidate, copy: AcceptedCopy) => void }): JSX.Element {
  const { t } = useTranslation('common');
  const [generation, setGeneration] = useState<AiGenerationResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => { setGeneration(null); setError(''); return () => controller.current?.abort(); }, [result]);
  const generate = async () => {
    if (controller.current || !result.candidates.length) return;
    const active = new AbortController();
    controller.current = active; setBusy(true); setError(''); setGeneration(null);
    try { setGeneration(await aiService.generate(result, active.signal)); }
    catch (cause) { if (!active.signal.aborted) setError(cause instanceof Error ? cause.message : 'AI_UNAVAILABLE'); }
    finally { controller.current = null; setBusy(false); }
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(t('ai.copied')); } catch { toast.error(t('ai.copyFailed')); }
  };
  const cancel = () => { controller.current?.abort(); setError('AI_CANCELLED'); setBusy(false); };
  return <Card variant="cream-light" padding="lg" className="gap-3">
    <h2 className="text-card-heading">{t('ai.title')}</h2>
    <p className="text-small-text">{t('ai.disclosure')}</p>
    <p className="text-caption text-muted-foreground">{t('ai.reviewNotice')}</p>
    <div className="flex flex-wrap gap-2"><Button onClick={() => void generate()} disabled={busy || !result.candidates.length}>{t('ai.generate')}</Button>{busy && <Button variant="outline" onClick={cancel}>{t('ai.cancel')}</Button>}</div>
    {busy && <p role="status" className="text-small-text">{t('ai.requesting')}</p>}
    {error && <p role="alert" className="text-small-text text-feedback-warning">{t(`ai.errors.${error}`, { defaultValue: t('ai.fallback') })}</p>}
    {generation && <div className="flex flex-col gap-3">
      <div className="rounded-[var(--radius-card-sm)] bg-brand-navy p-4 text-brand-cream"><p className="text-small-text">{generation.validated.summary}</p><p className="text-caption">{t('ai.usage', { input: generation.usage.inputTokens ?? '—', output: generation.usage.outputTokens ?? '—' })}</p></div>
      {generation.validated.recommendations.map(({ narrative, candidate, currentFinancialResult }) => <Card key={candidate.id} variant="cream-light" padding="lg" className="gap-2 border border-border">
        <h3 className="text-card-heading">{narrative.title}</h3><p className="text-small-text">{narrative.shortDescription}</p>
        <p className="text-caption">{candidate.promotionIds.join(' + ')} · {candidate.productIds.map((id) => result.productSnapshots.find((item) => item.id === id)?.name ?? id).join(' + ')}</p>
        <div className="grid gap-2 rounded-[var(--radius-card-sm)] bg-brand-navy p-3 text-brand-cream sm:grid-cols-3"><span>{t('recommendations.revenue')}: {currentFinancialResult.revenueSen == null ? '—' : formatMoney(currentFinancialResult.revenueSen)}</span><span>{t('recommendations.contribution')}: {currentFinancialResult.contributionSen == null ? '—' : formatMoney(currentFinancialResult.contributionSen)}</span><span>{t('recommendations.margin')}: {currentFinancialResult.contributionMarginBps == null ? '—' : `${(currentFinancialResult.contributionMarginBps / 100).toFixed(2)}%`}</span></div>
        <p className="text-small-text">{narrative.objectiveExplanation}</p>
        <div><strong className="text-small-text">{t('ai.copyLabel')}</strong><p className="text-small-text">{narrative.customerFacingCopy}</p><Button variant="outline" size="sm" onClick={() => void copy(narrative.customerFacingCopy)}>{t('ai.copy')}</Button></div>
        {narrative.socialMediaCaption && <div><strong className="text-small-text">{t('ai.caption')}</strong><p className="text-small-text">{narrative.socialMediaCaption}</p><Button variant="outline" size="sm" onClick={() => void copy(narrative.socialMediaCaption!)}>{t('ai.copy')}</Button></div>}
        {narrative.callToAction && <p className="text-small-text">{t('ai.cta')}: {narrative.callToAction}</p>}
        <details><summary className="cursor-pointer text-small-text font-semibold">{t('ai.details')}</summary><div className="mt-2 flex flex-col gap-2 text-small-text"><p>{t('ai.conditions')}: {narrative.offerConditions.join('; ') || '—'}</p><p>{t('ai.steps')}: {narrative.implementationSteps.join('; ')}</p><p>{t('ai.assumptions')}: {[...candidate.assumptions, ...narrative.assumptions].join('; ') || '—'}</p><p>{t('ai.psychology')}: {narrative.psychologyIds.join(', ') || '—'}</p><p>{t('ai.references')}: {narrative.referenceIds.join(', ') || '—'}</p><p>{t('ai.warnings')}: {[...narrative.warnings, ...candidate.warnings].join('; ') || '—'}</p></div></details>
        <Button className="w-fit" onClick={() => onUse(candidate, {
          marketingCopy: { title: narrative.title.slice(0, 120), shortDescription: narrative.shortDescription.slice(0, 300), customerFacingCopy: narrative.customerFacingCopy.slice(0, 600), callToAction: (narrative.callToAction ?? '').slice(0, 160), offerConditions: narrative.offerConditions.slice(0, 8).map((line) => line.slice(0, 200)) },
          psychologyIds: narrative.psychologyIds.slice(0, 30), referenceIds: narrative.referenceIds.slice(0, 30),
        })}>{t('recommendations.use')}</Button>
      </Card>)}
    </div>}
  </Card>;
}
