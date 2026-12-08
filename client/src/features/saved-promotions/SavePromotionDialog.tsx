import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { CampaignDraft } from '@/features/builder/types/builder.types';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldError } from '@/components/ui/label';
import { InlineAlert } from '@/components/feedback';
import { formatMoney } from '@/utils/money';
import type { SavedPromotion } from './saved-promotion.schema';
import { savedPromotionsRepository, SavedPromotionError } from './saved-promotions.repository';
import { buildSavedPromotionInput, builderOrigin, type EvaluationContext } from './saved-promotions.service';

interface SavePromotionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: CampaignDraft;
  evaluation: EvaluationContext | null;
  onSaved?: (record: SavedPromotion) => void;
}

function existingTarget(): SavedPromotion | null {
  const id = builderOrigin.get()?.savedPromotionId;
  if (!id) return null;
  try { return savedPromotionsRepository.getSavedPromotionById(id); } catch { return null; }
}

/** Explicit, merchant-initiated save of the current builder draft. */
export function SavePromotionDialog({ open, onOpenChange, ...props }: SavePromotionDialogProps): JSX.Element {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    {/* Mounted per opening so fields start from the current draft. */}
    {open && <SaveForm onClose={() => onOpenChange(false)} {...props} />}
  </Dialog>;
}

function SaveForm({ draft, evaluation, onSaved, onClose }: Omit<SavePromotionDialogProps, 'open' | 'onOpenChange'> & { onClose: () => void }): JSX.Element {
  const { t } = useTranslation('common');
  const [name, setName] = useState(draft.name);
  const [description, setDescription] = useState(draft.description.slice(0, 2000));
  const [start, setStart] = useState(draft.period?.start ?? '');
  const [end, setEnd] = useState(draft.period?.end ?? '');
  const [error, setError] = useState('');
  const [target] = useState(existingTarget);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  const result = evaluation?.result ?? null;
  const readyAllowed = Boolean(result?.status === 'calculated' && draft.goal && draft.blocks.length);
  const periodInvalid = Boolean((start || end) && (!start || !end || end < start));

  const submit = (status: 'draft' | 'ready') => {
    if (busy.current) return;
    if (!name.trim()) { setError('NAME_REQUIRED'); return; }
    if (periodInvalid) { setError('PERIOD_INVALID'); return; }
    if (status === 'ready' && !readyAllowed) { setError('READY_NOT_ALLOWED'); return; }
    busy.current = true; setPending(true);
    try {
      const base = buildSavedPromotionInput(draft, evaluation, draft.blocks[0]?.datasetVersion ?? 'unknown');
      const fields = { ...base, campaignName: name.trim(), campaignDescription: description, campaignPeriod: start && end ? { start, end } : null, status };
      const saved = target
        ? savedPromotionsRepository.updateSavedPromotion(target.id, { ...fields, posterSettings: target.posterSettings, marketingCopy: fields.marketingCopy ?? target.marketingCopy })
        : savedPromotionsRepository.createSavedPromotion(fields);
      builderOrigin.set({ savedPromotionId: saved.id, source: saved.recommendationSource, marketingCopy: saved.marketingCopy, productIds: saved.productReferences, psychologyIds: saved.relatedPsychologyIds, referenceIds: saved.relatedBusinessReferenceIds });
      toast.success(t(target ? 'saved.dialog.updated' : 'saved.dialog.saved'));
      onSaved?.(saved);
      onClose();
    } catch (cause) {
      setError(cause instanceof SavedPromotionError ? cause.code : 'SAVED_WRITE_FAILED');
    } finally { busy.current = false; setPending(false); }
  };

  return <DialogContent>
      <DialogHeader>
        <DialogTitle>{t(target ? 'saved.dialog.updateTitle' : 'saved.dialog.title')}</DialogTitle>
        <DialogDescription>{t('saved.dialog.description')}</DialogDescription>
      </DialogHeader>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="save-name">{t('saved.dialog.name')}</Label>
          <Input id="save-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={error === 'NAME_REQUIRED' || undefined} />
          {error === 'NAME_REQUIRED' && <FieldError>{t('builder.validation.REQUIRED')}</FieldError>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="save-description">{t('saved.dialog.descriptionField')}</Label>
          <Textarea id="save-description" maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5"><Label htmlFor="save-start">{t('saved.dialog.start')}</Label><Input id="save-start" type="date" value={start} onChange={(event) => setStart(event.target.value)} /></div>
          <div className="flex min-w-0 flex-col gap-1.5"><Label htmlFor="save-end">{t('saved.dialog.end')}</Label><Input id="save-end" type="date" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} /></div>
        </div>
        {periodInvalid && <FieldError>{t('saved.dialog.periodInvalid')}</FieldError>}
        <div className="rounded-[var(--radius-card-sm)] bg-brand-cream p-4 text-small-text">
          <p className="font-semibold">{t('saved.dialog.statusLabel')}</p>
          <p className="text-muted-foreground">{t(readyAllowed ? 'saved.dialog.readyHint' : 'saved.dialog.draftOnlyHint')}</p>
          {result?.status === 'calculated' && <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
            <dt>{t('saved.fields.price')}</dt><dd className="font-bold">{result.revenueSen === null ? '—' : formatMoney(result.revenueSen)}</dd>
            <dt>{t('saved.fields.contribution')}</dt><dd className="font-bold">{result.contributionSen === null ? '—' : formatMoney(result.contributionSen)}</dd>
            <dt>{t('saved.fields.margin')}</dt><dd className="font-bold">{result.contributionMarginBps === null ? '—' : `${(result.contributionMarginBps / 100).toFixed(2)}%`}</dd>
          </dl>}
          <p className="mt-2 text-caption text-muted-foreground">{t('saved.dialog.snapshotNote')}</p>
        </div>
        {error && error !== 'NAME_REQUIRED' && <InlineAlert kind="error" message={t(`saved.errors.${error}`, { defaultValue: t('saved.errors.SAVED_WRITE_FAILED') })} />}
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose} disabled={pending}>{t('common.cancel')}</Button>
        <Button variant="outline" onClick={() => submit('draft')} loading={pending}>{t('saved.dialog.saveDraft')}</Button>
        <Button variant="primary" onClick={() => submit('ready')} disabled={!readyAllowed || pending}>{t('saved.dialog.saveReady')}</Button>
      </DialogFooter>
    </DialogContent>;
}
