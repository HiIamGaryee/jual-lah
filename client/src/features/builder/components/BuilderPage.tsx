import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { m as motion } from 'motion/react';
import {
  Plus, Trash2, Copy, ChevronUp, ChevronDown, CheckCircle2, AlertCircle, Info, ArrowRight, Search,
} from 'lucide-react';
import { usePromotionBuilder } from '../hooks/usePromotionBuilder';
import { builderDraftStore, useDraftStatus } from '../hooks/useBuilderDraftStore';
import { builderOrigin } from '@/features/saved-promotions/saved-promotions.service';
import { SavePromotionDialog } from '@/features/saved-promotions/SavePromotionDialog';
import { DynamicFieldRenderer } from './DynamicFieldRenderer';
import { visibleFieldKeys } from '../utils/field-dependencies';
import { PageHeader } from '@/components/navigation/headers';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Label, FieldHint, FieldError } from '@/components/ui/label';
import { SelectField, SearchField } from '@/components/forms/fields';
import { LoadingSpinner, ErrorState, CardSkeleton } from '@/components/feedback';
import { promotionIllustration } from '@/features/promotions/constants';
import { filterPromotions } from '@/features/promotions/utils/promotion-filters';
import type { PromotionId, SalesGoalId } from '@jual-lah/shared';
import { MAX_PROMOTION_BLOCKS, type CombinationMode } from '../types/builder.types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const GOAL_OPTIONS: Array<{ value: SalesGoalId; labelKey: string }> = [
  { value: 'increase_sales_volume', labelKey: 'goalSellMore' },
  { value: 'increase_average_order_value', labelKey: 'goalAov' },
  { value: 'attract_new_customers', labelKey: 'goalAttract' },
  { value: 'clear_inventory', labelKey: 'goalClearStock' },
  { value: 'increase_profit', labelKey: 'goalProfit' },
  { value: 'encourage_repeat_purchase', labelKey: 'goalRepeat' },
];

const COMBINATION_MODES: Array<{ value: CombinationMode; labelKey: string; descKey: string }> = [
  { value: 'independent', labelKey: 'modeIndependent', descKey: 'modeIndependentDesc' },
  { value: 'combined', labelKey: 'modeCombined', descKey: 'modeCombinedDesc' },
  { value: 'alternative', labelKey: 'modeAlternative', descKey: 'modeAlternativeDesc' },
];

/**
 * Bina Promo — the dynamic promotion builder. One campaign, multiple
 * independent promotion blocks configured from canonical dataset metadata.
 */
export default function BuilderPage(): JSX.Element {
  const { t } = useTranslation('common');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const builder = usePromotionBuilder();
  const { datasetStatus, initializedFromUrl, draft, addBlock, setInitializedFromUrl } = builder;
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorSearch, setSelectorSearch] = useState('');
  const [touched, setTouched] = useState(false);
  const urlHandled = useRef(false);
  const [incomingType, setIncomingType] = useState<PromotionId | null>(null);
  const draftStatus = useDraftStatus();
  const [saveOpen, setSaveOpen] = useState(false);

  // Library entry: /app/builder?type=P01 → add the selected promotion once.
  useEffect(() => {
    if (datasetStatus !== 'ready' || initializedFromUrl || urlHandled.current || draftStatus === 'invalid') return;
    urlHandled.current = true;
    const type = searchParams.get('type');
    if (type && /^[Pp]\d{2}$/.test(type)) {
      const id = type.toUpperCase() as PromotionId;
      setInitializedFromUrl(true);
      if (draft.blocks.length > 0) setIncomingType(id);
      else if (addBlock(id)) toast.info(t('member.builder.templateSelected', { id }));
    } else {
      setInitializedFromUrl(true);
    }
  }, [datasetStatus, initializedFromUrl, draft.blocks.length, addBlock, setInitializedFromUrl, draftStatus, searchParams, t]);

  const campaignError = touched
    ? {
        name: builder.draft.name.trim() === '' ? 'REQUIRED' : undefined,
        goal: builder.draft.goal === null ? 'REQUIRED' : undefined,
        noBlocks: builder.draft.blocks.length === 0 ? 'NO_BLOCKS' : undefined,
      }
    : { name: undefined, goal: undefined, noBlocks: undefined };

  const productsInvolved = useMemo(() => {
    const ids = new Set<string>();
    for (const block of builder.draft.blocks) {
      for (const value of Object.values(block.values)) {
        if (value.type === 'product_select' && value.productId) ids.add(value.productId);
        if (value.type === 'product_multi_select') value.productIds.forEach((id) => ids.add(id));
        if (value.type === 'product_quantity_list') value.items.forEach((i) => ids.add(i.productId));
        if (value.type === 'package_tiers') value.tiers.forEach((tier) => tier.items.forEach((i) => ids.add(i.productId)));
      }
    }
    return ids.size;
  }, [builder.draft.blocks]);

  const attemptContinue = () => {
    setTouched(true);
    const incomplete = builder.completeness.filter((c) => c.status === 'incomplete');
    if (
      builder.draft.name.trim() === '' ||
      builder.draft.goal === null ||
      builder.draft.blocks.length === 0 ||
      incomplete.length > 0
    ) {
      toast.warning(t('builder.cta.incomplete'));
      return;
    }
    // Publish the validated draft to the in-session store for Step 09.
    if (!builderDraftStore.flush()) { toast.error(t('builder.localDraft.saveError')); return; }
    navigate('/app/profit-check');
  };

  const allPromotions = useMemo(() => [...builder.definitions.values()], [builder.definitions]);
  const selectorResults = useMemo(
    () => filterPromotions(allPromotions, {
      search: selectorSearch, goal: null, category: null, business: null,
    }),
    [allPromotions, selectorSearch],
  );

  if (builder.datasetStatus === 'loading') {
    return (
      <div className="flex flex-col gap-5 py-8">
        <LoadingSpinner label={t('builder.loading')} />
        <CardSkeleton />
      </div>
    );
  }

  if (builder.datasetStatus === 'error') {
    return <ErrorState title={t('promotions.errors.loadFailed')} description={t('common.retryHint')} />;
  }

  if (draftStatus === 'invalid') {
    return <ErrorState title={t('builder.localDraft.invalid')} description={t('builder.localDraft.invalidHint')} onRetry={() => {
      if (window.confirm(t('builder.localDraft.replaceConfirmation'))) { builderDraftStore.clear(); builderOrigin.clear(); }
    }} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={t('builder.eyebrow')}
        title={t('builder.title')}
        description={t('builder.description')}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-caption text-muted-foreground">
        <span role="status">{t(`builder.localDraft.${draftStatus}`)}</span>
        <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => {
          if (builder.draft.blocks.length === 0 && !builder.draft.name.trim() || window.confirm(t('builder.localDraft.replaceConfirmation'))) { builderDraftStore.clear(); builderOrigin.clear(); }
        }}>{t('builder.localDraft.newDraft')}</Button>
        <Button variant="outline" size="sm" onClick={() => setSaveOpen(true)} disabled={!builder.draft.name.trim() && builder.draft.blocks.length === 0}>{t('saved.actions.saveDraft')}</Button>
        </div>
      </div>
      <SavePromotionDialog open={saveOpen} onOpenChange={setSaveOpen} draft={builder.draft} evaluation={null} />
      <Dialog open={incomingType !== null} onOpenChange={(open) => { if (!open) setIncomingType(null); }}>
        <DialogContent><DialogHeader><DialogTitle>{t('builder.localDraft.incomingTitle')}</DialogTitle><DialogDescription>{t('builder.localDraft.incomingDescription')}</DialogDescription></DialogHeader><DialogFooter>
          <DialogClose asChild><Button variant="ghost">{t('common.cancel')}</Button></DialogClose>
          <Button variant="outline" onClick={() => { if (incomingType) builder.addBlock(incomingType); setIncomingType(null); }}>{t('builder.localDraft.addToDraft')}</Button>
          <Button variant="primary" onClick={() => { if (incomingType) { builderDraftStore.clear(); builderOrigin.clear(); builder.addBlock(incomingType); } setIncomingType(null); }}>{t('builder.localDraft.startNew')}</Button>
        </DialogFooter></DialogContent>
      </Dialog>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* LEFT: campaign + blocks */}
        <div className="flex flex-col gap-4">
          {/* Campaign information */}
          <Card variant="cream-light" padding="lg">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="campaign-name">
                  {t('builder.campaign.name')} <span className="text-accent" aria-hidden>*</span>
                </Label>
                <Input
                  id="campaign-name"
                  placeholder={t('builder.campaign.namePlaceholder')}
                  maxLength={100}
                  value={builder.draft.name}
                  onChange={(e) => builder.setCampaignInfo({ name: e.target.value })}
                />
                {campaignError.name && <FieldError>{t('builder.validation.REQUIRED')}</FieldError>}
              </div>

              <SelectField
                label={t('builder.campaign.goal')}
                value={builder.draft.goal ?? ''}
                onValueChange={(v) => builder.setCampaignInfo({ goal: v as SalesGoalId })}
                options={GOAL_OPTIONS.map((g) => ({ value: g.value, label: t(`promotions.goals.${g.labelKey}`) }))}
                error={campaignError.goal ? t('builder.validation.REQUIRED') : undefined}
                required
              />

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="campaign-desc">{t('builder.campaign.description')}</Label>
                <Textarea
                  id="campaign-desc"
                  maxLength={500}
                  value={builder.draft.description}
                  onChange={(e) => builder.setCampaignInfo({ description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="campaign-start">{t('builder.campaign.start')}</Label>
                  <Input
                    id="campaign-start"
                    type="date"
                    value={builder.draft.period?.start ?? ''}
                    onChange={(e) =>
                      builder.setCampaignInfo({
                        period: {
                          start: e.target.value,
                          end: builder.draft.period?.end ?? e.target.value,
                        },
                      })
                    }
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="campaign-end">{t('builder.campaign.end')}</Label>
                  <Input
                    id="campaign-end"
                    type="date"
                    min={builder.draft.period?.start || undefined}
                    value={builder.draft.period?.end ?? ''}
                    onChange={(e) =>
                      builder.setCampaignInfo({
                        period: {
                          start: builder.draft.period?.start ?? e.target.value,
                          end: e.target.value,
                        },
                      })
                    }
                  />
                  <FieldHint>{t('builder.campaign.periodHint')}</FieldHint>
                </div>
              </div>

              {/* Combination mode */}
              <fieldset className="flex flex-col gap-2">
                <legend className="text-small-heading">{t('builder.combination.title')}</legend>
                <div role="radiogroup" aria-label={t('builder.combination.title')} className="flex flex-col gap-2">
                  {COMBINATION_MODES.map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      role="radio"
                      aria-checked={builder.draft.combinationMode === mode.value}
                      onClick={() => builder.setCombinationMode(mode.value)}
                      className={cn(
                        'flex flex-col items-start rounded-[var(--radius-card-sm)] border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        builder.draft.combinationMode === mode.value
                          ? 'border-accent bg-brand-cream'
                          : 'border-border bg-card hover:bg-brand-cream-light',
                      )}
                    >
                      <span className="text-small-text font-bold">{t(`builder.combination.${mode.labelKey}`)}</span>
                      <span className="text-caption text-muted-foreground">{t(`builder.combination.${mode.descKey}`)}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </Card>

          {/* Promotion blocks */}
          {builder.draft.blocks.length === 0 && (
            <Card variant="cream-light" padding="lg" className="items-center gap-3 text-center">
              <p className="text-small-text font-semibold text-muted-foreground">
                {t('builder.empty.title')}
              </p>
              <p className="text-small-text text-muted-foreground">{t('builder.empty.hint')}</p>
              <Button variant="brand" size="lg" onClick={() => setSelectorOpen(true)}>
                <Plus aria-hidden />
                {t('builder.addCta')}
              </Button>
            </Card>
          )}

          {builder.draft.blocks.map((block, index) => {
            const def = builder.definitions.get(block.promotionId);
            if (!def) return null;
            const Illustration = promotionIllustration(block.promotionId);
            const complete = builder.completeness.find((c) => c.blockId === block.blockId);
            const visible = visibleFieldKeys(block.promotionId, def.configurationFields, block.values);
            return (
              <motion.div
                key={block.blockId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                <Card variant="cream-light" padding="lg" className="gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Illustration className="h-12 w-12 shrink-0" aria-hidden />
                      <div className="flex flex-col">
                        <h3 className="text-card-heading leading-tight">
                          <span className="text-caption font-extrabold text-muted-foreground">{def.id} · </span>
                          {def.name.ms}
                        </h3>
                        <span className="text-caption text-muted-foreground">
                          {def.categoryIds.map((c) => t(`promotionCategories.${c}`)).join(' · ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {/* Block status — icon + text, never color alone */}
                      {complete?.status === 'complete' && (
                        <span className="flex items-center gap-1 text-caption font-bold text-feedback-success">
                          <CheckCircle2 className="size-4" aria-hidden />
                          {t('builder.status.complete')}
                        </span>
                      )}
                      {complete?.status === 'incomplete' && (
                        <span className="flex items-center gap-1 text-caption font-bold text-feedback-warning">
                          <AlertCircle className="size-4" aria-hidden />
                          {t('builder.status.incomplete')}
                        </span>
                      )}
                      {complete?.status === 'needs_review' && (
                        <span className="flex items-center gap-1 text-caption font-bold text-muted-foreground">
                          <Info className="size-4" aria-hidden />
                          {t('builder.status.needsReview')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Block actions */}
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="ghost" size="icon-sm"
                      aria-label={t('builder.blocks.moveUp', { name: def.name.ms })}
                      disabled={index === 0}
                      onClick={() => builder.moveBlock(block.blockId, -1)}
                    >
                      <ChevronUp aria-hidden />
                    </Button>
                    <Button
                      variant="ghost" size="icon-sm"
                      aria-label={t('builder.blocks.moveDown', { name: def.name.ms })}
                      disabled={index === builder.draft.blocks.length - 1}
                      onClick={() => builder.moveBlock(block.blockId, 1)}
                    >
                      <ChevronDown aria-hidden />
                    </Button>
                    <Button
                      variant="ghost" size="icon-sm"
                      aria-label={t('builder.blocks.duplicate', { name: def.name.ms })}
                      onClick={() => void builder.duplicateBlock(block.blockId)}
                    >
                      <Copy aria-hidden />
                    </Button>
                    <Button
                      variant="ghost" size="icon-sm"
                      aria-label={t('builder.blocks.remove', { name: def.name.ms })}
                      onClick={() => builder.removeBlock(block.blockId)}
                      className="text-feedback-error"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>

                  {/* Dynamic fields from canonical metadata */}
                  <CardContent className="gap-4">
                    {def.configurationFields
                      .filter((field) => visible.has(field.key))
                      .map((field) => (
                        <DynamicFieldRenderer
                          key={field.key}
                          field={field}
                          value={block.values[field.key]}
                          onChange={(value) => builder.setFieldValue(block.blockId, field.key, value)}
                          error={
                            complete?.missingFields.includes(field.key) && touched ? 'REQUIRED' : undefined
                          }
                        />
                      ))}
                  </CardContent>

                  {/* Future-tracking honesty note */}
                  {def.operationalRequirements.includes('future_tracking_required') && (
                    <p className="text-caption font-semibold text-feedback-warning" role="status">
                      {t('builder.blocks.trackingNote')}
                    </p>
                  )}
                </Card>
              </motion.div>
            );
          })}

          {/* Add promotion */}
          <Button
            variant="primary"
            size="lg"
            onClick={() => setSelectorOpen(true)}
            disabled={builder.draft.blocks.length >= MAX_PROMOTION_BLOCKS}
          >
            <Plus aria-hidden />
            {t('builder.addCta')}
          </Button>
          {builder.draft.blocks.length >= MAX_PROMOTION_BLOCKS && (
            <p className="text-small-text font-semibold text-feedback-warning" role="status">
              {t('builder.limitReached')}
            </p>
          )}
        </div>

        {/* RIGHT: summary (mobile: below) */}
        <div className="flex flex-col gap-4">
          <Card variant="navy" padding="lg" className="gap-3 text-brand-cream">
            <h2 className="text-card-heading">{t('builder.summary.title')}</h2>
            <dl className="flex flex-col gap-2 text-small-text">
              <div className="flex justify-between border-b border-white/10 pb-2">
                <dt className="opacity-75">{t('builder.summary.name')}</dt>
                <dd className="font-semibold">{builder.draft.name || '—'}</dd>
              </div>
              <div className="flex justify-between border-b border-white/10 pb-2">
                <dt className="opacity-75">{t('builder.summary.goal')}</dt>
                <dd className="font-semibold">
                  {builder.draft.goal ? t(`promotions.goals.${GOAL_OPTIONS.find((g) => g.value === builder.draft.goal)?.labelKey}`) : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-white/10 pb-2">
                <dt className="opacity-75">{t('builder.summary.blocks')}</dt>
                <dd className="font-semibold tabular-nums">{builder.draft.blocks.length}</dd>
              </div>
              <div className="flex justify-between border-b border-white/10 pb-2">
                <dt className="opacity-75">{t('builder.summary.products')}</dt>
                <dd className="font-semibold tabular-nums">{productsInvolved}</dd>
              </div>
              <div className="flex justify-between border-b border-white/10 pb-2">
                <dt className="opacity-75">{t('builder.summary.incomplete')}</dt>
                <dd className="font-semibold tabular-nums">
                  {builder.completeness.filter((c) => c.status === 'incomplete').length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="opacity-75">{t('builder.summary.compatibility')}</dt>
                <dd className="font-semibold">
                  {builder.draft.combinationMode === 'combined' && builder.draft.blocks.length > 1
                    ? t('builder.summary.requiresReview')
                    : t('builder.summary.ok')}
                </dd>
              </div>
            </dl>

            {/* Compatibility warnings */}
            {builder.conflicts.length > 0 && (
              <div className="flex flex-col gap-2" aria-live="polite">
                {builder.conflicts.map((warning, i) => (
                  <p
                    key={i}
                    className={cn(
                      'flex items-start gap-2 rounded-[var(--radius-card-sm)] p-2.5 text-caption font-semibold',
                      warning.level === 'error' && 'bg-feedback-error-surface text-feedback-error',
                      warning.level === 'warning' && 'bg-feedback-warning-surface text-feedback-warning',
                      warning.level === 'info' && 'bg-white/10 text-brand-cream',
                    )}
                    role={warning.level === 'error' ? 'alert' : 'status'}
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {t(`builder.conflicts.${warning.messageKey}`)}
                  </p>
                ))}
              </div>
            )}

            <p className="text-caption opacity-70">{t('builder.summary.readyNote')}</p>
            <Button variant="brand" size="xl" onClick={attemptContinue}>
              {t('builder.cta.checkProfit')}
              <ArrowRight aria-hidden />
            </Button>
            <p className="text-caption opacity-60">{t('builder.cta.pendingNote')}</p>
          </Card>
        </div>
      </div>

      {/* Add-promotion selector dialog */}
      <Dialog open={selectorOpen} onOpenChange={setSelectorOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{t('builder.selector.title')}</DialogTitle>
            <DialogDescription>{t('builder.selector.description')}</DialogDescription>
          </DialogHeader>
          <SearchField
            label={t('builder.selector.searchLabel')}
            value={selectorSearch}
            onValueChange={setSelectorSearch}
            placeholder={t('builder.selector.searchPlaceholder')}
          />
          <div role="listbox" aria-label={t('builder.selector.title')} className="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto">
            {selectorResults.map((promotion) => {
              const Illustration = promotionIllustration(promotion.id);
              return (
                <button
                  key={promotion.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  disabled={builder.draft.blocks.length >= MAX_PROMOTION_BLOCKS}
                  onClick={() => {
                    const blockId = builder.addBlock(promotion.id);
                    if (blockId) {
                      setSelectorOpen(false);
                      setSelectorSearch('');
                    }
                  }}
                  className="flex items-center gap-3 rounded-[var(--radius-card-sm)] bg-card p-3 text-left transition-colors hover:bg-brand-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  <Illustration className="h-10 w-10 shrink-0" aria-hidden />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-small-text font-bold">
                      <span className="text-caption text-muted-foreground">{promotion.id} · </span>
                      {promotion.name.ms}
                    </span>
                    <span className="truncate text-caption text-muted-foreground">{promotion.description.ms}</span>
                    <span className="text-caption font-semibold text-accent">
                      {promotion.categoryIds.map((c) => t(`promotionCategories.${c}`)).join(' · ')}
                    </span>
                  </span>
                </button>
              );
            })}
            {selectorResults.length === 0 && (
              <p className="flex items-center gap-2 p-3 text-small-text text-muted-foreground">
                <Search className="size-4" aria-hidden />
                {t('promotions.empty.noResults')}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t('common.close')}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
