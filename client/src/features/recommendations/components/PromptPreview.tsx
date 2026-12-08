import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Download } from 'lucide-react';
import type { PromptPayload } from '@jual-lah/shared/ai';
import type { RecommendationOutput } from '@jual-lah/shared/intelligence';
import { promptService } from '../services/prompt.service';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function PromptPreview({ result }: { result: RecommendationOutput }): JSX.Element {
  const { t } = useTranslation('common');
  const [payload, setPayload] = useState<PromptPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const generate = async () => {
    setBusy(true); setMessage(''); setPayload(null);
    try { setPayload(await promptService.generate(result)); }
    catch { setMessage(t('promptPreview.staleOrInvalid')); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!payload) return;
    try { await promptService.generate(result, payload.candidateIds); }
    catch { setPayload(null); setMessage(t('promptPreview.staleOrInvalid')); return; }
    try {
      await navigator.clipboard.writeText(`${payload.systemPrompt}\n\n${payload.userPrompt}`);
      setMessage(t('promptPreview.copied'));
    } catch { setMessage(t('ai.copyFailed')); }
  };
  const download = async () => {
    if (!payload) return;
    try {
      await promptService.generate(result, payload.candidateIds);
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `jual-lah-prompt-${payload.promptVersion}.json`; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch { setPayload(null); setMessage(t('promptPreview.staleOrInvalid')); }
  };
  return <Card variant="navy" padding="lg" className="max-w-full gap-3">
    <div><h2 className="text-card-heading">{t('promptPreview.title')}</h2><p className="text-small-text opacity-80">{t('promptPreview.description')}</p></div>
    <Button variant="primary" className="w-fit" onClick={() => void generate()} loading={busy}>{t('promptPreview.generate')}</Button>
    {payload && <>
      <p className="text-small-text">{t('promptPreview.summary', { version: payload.promptVersion, products: payload.metrics.productCount, rules: payload.metrics.ruleCount, psychology: payload.metrics.psychologyCount, references: payload.metrics.referenceCount, candidates: payload.metrics.candidateCount, tokens: payload.metrics.approximateTokens })}</p>
      <p className="text-caption opacity-80">{t('promptPreview.estimateNotice')}</p>
      {payload.warnings.map((warning) => <p key={warning} role="status" className="text-caption">{t(`promptPreview.${warning}`)}</p>)}
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => void copy()}><Copy aria-hidden />{t('promptPreview.copy')}</Button><Button variant="outline" size="sm" onClick={() => void download()}><Download aria-hidden />{t('promptPreview.download')}</Button></div>
      <details className="min-w-0 max-w-full"><summary className="min-h-11 cursor-pointer text-small-text font-semibold">{t('promptPreview.expand')}</summary><pre className="mt-2 max-h-96 w-full max-w-full overflow-auto whitespace-pre-wrap break-all rounded-lg bg-brand-black p-3 text-xs text-brand-cream" aria-label={t('promptPreview.fullPrompt')}>{`${payload.systemPrompt}\n\n${payload.userPrompt}`}</pre></details>
    </>}
    {message && <p role="status" className="text-small-text">{message}</p>}
  </Card>;
}
