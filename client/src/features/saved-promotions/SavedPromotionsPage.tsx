import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Archive, ArchiveRestore, Bookmark, Copy, Eye, Image, MoreHorizontal, Pencil, RefreshCw, Trash2, type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/forms/fields';
import { EmptyState, ErrorState, InlineAlert } from '@/components/feedback';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import { fetchPromotionLibrary } from '@/features/promotions/services/promotion-knowledge.service';
import { useAllProducts } from '@/features/products/hooks/useProducts';
import { posterAssetsRepository } from '@/features/posters/poster-assets.repository';
import { referencedAssetIds } from '@/features/posters/poster.service';
import { useUiStore } from '@/stores/ui.store';
import { formatMoney } from '@/utils/money';
import { cn } from '@/lib/utils';
import type { SavedPromotion } from './saved-promotion.schema';
import {
  SAVED_SORTS, SAVED_STATUS_FILTERS, SavedPromotionError, checkFreshness, querySavedPromotions, savedPromotionsRepository, useSavedPromotions,
  type Freshness, type FreshnessReport, type SavedSort, type SavedStatusFilter,
} from './saved-promotions.repository';
import { openInBuilder, recalculateSavedPromotion, type RecalculationOutcome } from './saved-promotions.service';

const FRESHNESS_STYLE: Record<Freshness, string> = {
  current: 'bg-feedback-success-surface text-feedback-success',
  outdated: 'bg-feedback-warning-surface text-feedback-warning',
  needs_review: 'bg-feedback-error-surface text-feedback-error',
  not_calculated: 'bg-brand-cream text-brand-navy',
};
const STATUS_STYLE: Record<SavedPromotion['status'], string> = {
  draft: 'bg-brand-cream text-brand-navy',
  ready: 'bg-brand-navy text-brand-cream',
  archived: 'bg-brand-cream-light text-muted-foreground border border-border',
};

type CardAction = 'view' | 'edit' | 'duplicate' | 'recalculate' | 'poster' | 'archive' | 'restore' | 'delete';
const CARD_ACTIONS: Array<{ id: CardAction; icon: LucideIcon; separated?: boolean }> = [
  { id: 'view', icon: Eye }, { id: 'edit', icon: Pencil }, { id: 'duplicate', icon: Copy }, { id: 'recalculate', icon: RefreshCw },
  { id: 'poster', icon: Image }, { id: 'archive', icon: Archive, separated: true }, { id: 'restore', icon: ArchiveRestore, separated: true }, { id: 'delete', icon: Trash2 },
];

const margin = (bps: number | null | undefined) => bps === null || bps === undefined ? '—' : `${(bps / 100).toFixed(2)}%`;
const money = (sen: number | null | undefined) => sen === null || sen === undefined ? '—' : formatMoney(sen);

/** /app/saved — locally saved promotions with search, filters and lifecycle actions. */
export default function SavedPromotionsPage(): JSX.Element {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const locale = useUiStore((state) => state.locale);
  const [params, setParams] = useSearchParams();
  const saved = useSavedPromotions();
  const { products, error: productsError } = useAllProducts();
  const [typeNames, setTypeNames] = useState<Map<string, string>>(new Map());
  const [search, setSearch] = useState('');
  const [promotionId, setPromotionId] = useState<string | null>(null);
  const [sort, setSort] = useState<SavedSort>('updated_desc');
  const [viewing, setViewing] = useState<SavedPromotion | null>(null);
  const [deleting, setDeleting] = useState<SavedPromotion | null>(null);
  const [editing, setEditing] = useState<SavedPromotion | null>(null);
  const [recalculation, setRecalculation] = useState<RecalculationOutcome | null>(null);
  const statusParam = params.get('status');
  const status: SavedStatusFilter = (SAVED_STATUS_FILTERS as readonly string[]).includes(statusParam ?? '') ? statusParam as SavedStatusFilter : 'all';

  useEffect(() => {
    let cancelled = false;
    fetchPromotionLibrary().then((library) => { if (!cancelled) setTypeNames(new Map(library.promotions.map((item) => [item.id, item.name[locale]]))); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [locale]);

  const typeName = (id: string) => typeNames.get(id) ?? id;
  const items = useMemo(() => saved.status === 'ready' ? saved.items : [], [saved]);
  const visible = useMemo(() => querySavedPromotions(items, { search, status, promotionId, sort }, (id) => typeNames.get(id) ?? id), [items, search, status, promotionId, sort, typeNames]);
  const typeOptions = useMemo(() => [...new Set(items.flatMap((item) => item.promotionBlocks.map((block) => block.promotionId)))].sort(), [items]);
  const summary = useMemo(() => ([
    { key: 'active', value: items.filter((item) => item.status !== 'archived').length },
    { key: 'ready', value: items.filter((item) => item.status === 'ready').length },
    { key: 'draft', value: items.filter((item) => item.status === 'draft').length },
    { key: 'archived', value: items.filter((item) => item.status === 'archived').length },
  ]), [items]);

  const fail = (cause: unknown) => toast.error(t(`saved.errors.${cause instanceof SavedPromotionError ? cause.code : cause instanceof Error ? cause.message : 'SAVED_WRITE_FAILED'}`, { defaultValue: t('saved.errors.SAVED_WRITE_FAILED') }));

  const edit = (record: SavedPromotion) => {
    try { openInBuilder(record); setEditing(null); navigate('/app/builder'); } catch (cause) { fail(cause); }
  };

  const act = async (action: CardAction, record: SavedPromotion) => {
    try {
      switch (action) {
        case 'view': setViewing(record); break;
        case 'edit': {
          const current = builderDraftStore.get();
          if (current.blocks.length || current.name.trim()) setEditing(record); else edit(record);
          break;
        }
        case 'duplicate': savedPromotionsRepository.duplicateSavedPromotion(record.id, t('saved.copySuffix'), products); toast.success(t('saved.toast.duplicated')); break;
        case 'recalculate': setRecalculation(await recalculateSavedPromotion(record.id)); break;
        case 'poster': navigate(`/app/poster?promotionId=${encodeURIComponent(record.id)}`); break;
        case 'archive': savedPromotionsRepository.archiveSavedPromotion(record.id); toast.success(t('saved.toast.archived')); break;
        case 'restore': savedPromotionsRepository.restoreSavedPromotion(record.id, products); toast.success(t('saved.toast.restored')); break;
        case 'delete': setDeleting(record); break;
      }
    } catch (cause) { fail(cause); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      savedPromotionsRepository.deleteSavedPromotion(deleting.id);
      toast.success(t('saved.toast.deleted'));
      // Photos still used by other saved posters or the manual draft are kept.
      await posterAssetsRepository.cleanupUnreferenced(referencedAssetIds(savedPromotionsRepository.listSavedPromotions()));
    } catch (cause) { fail(cause); }
    setDeleting(null);
  };

  if (saved.status === 'error') {
    return <div className="flex flex-col gap-5"><PageHeader title={t('saved.title')} description={t('saved.description')} />
      <ErrorState title={t(`saved.errors.${saved.code}`)} description={t('saved.errors.corruptHint')} /></div>;
  }

  return <div className="flex min-w-0 flex-col gap-5 pb-4">
    <PageHeader title={t('saved.title')} description={t('saved.description')} />
    {productsError && <InlineAlert kind="warning" message={t('saved.errors.productsUnreadable')} />}

    <section aria-label={t('saved.summaryLabel')} className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
      {summary.map((item) => <Card key={item.key} variant={item.key === 'active' ? 'navy' : 'cream-light'} padding="md" className="gap-1">
        <span className="text-caption font-semibold opacity-80">{t(`saved.summary.${item.key}`)}</span>
        <span className="text-financial tabular-nums">{item.value}</span>
      </Card>)}
    </section>

    <div className="flex min-w-0 flex-col gap-3">
      <SearchField label={t('saved.search')} placeholder={t('saved.searchPlaceholder')} value={search} onValueChange={setSearch} id="saved-search" />
      <div role="tablist" aria-label={t('saved.statusFilter')} className="flex min-w-0 flex-wrap gap-2">
        {SAVED_STATUS_FILTERS.map((option) => <Button key={option} role="tab" aria-selected={status === option} size="sm" variant={status === option ? 'primary' : 'outline'}
          onClick={() => setParams((current) => { const next = new URLSearchParams(current); if (option === 'all') next.delete('status'); else next.set('status', option); return next; }, { replace: true })}>
          {t(`saved.status.${option}`)}
        </Button>)}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <Select value={promotionId ?? 'all'} onValueChange={(value) => setPromotionId(value === 'all' ? null : value)}>
          <SelectTrigger aria-label={t('saved.typeFilter')}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('saved.allTypes')}</SelectItem>
            {typeOptions.map((id) => <SelectItem key={id} value={id}>{typeName(id)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(value) => setSort(value as SavedSort)}>
          <SelectTrigger aria-label={t('saved.sortLabel')}><SelectValue /></SelectTrigger>
          <SelectContent>{SAVED_SORTS.map((option) => <SelectItem key={option} value={option}>{t(`saved.sort.${option}`)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>

    {items.length === 0 ? <EmptyState title={t('saved.empty.title')} description={t('saved.empty.description')}
      action={<Button asChild variant="brand" size="lg"><Link to="/app/builder"><Bookmark aria-hidden />{t('saved.empty.action')}</Link></Button>} />
      : visible.length === 0 ? <EmptyState title={t('saved.noResults.title')} description={t('saved.noResults.description')} />
      : <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        {visible.map((record) => <SavedPromotionCard key={record.id} record={record} report={checkFreshness(record, products)} typeName={typeName} onAction={(action) => void act(action, record)} />)}
      </div>}

    <Dialog open={viewing !== null} onOpenChange={(open) => { if (!open) setViewing(null); }}>
      {viewing && <DialogContent>
        <DialogHeader><DialogTitle>{viewing.campaignName}</DialogTitle><DialogDescription>{viewing.campaignDescription || t('saved.noDescription')}</DialogDescription></DialogHeader>
        <SavedPromotionDetail record={viewing} report={checkFreshness(viewing, products)} typeName={typeName} />
        <DialogFooter><Button variant="ghost" onClick={() => setViewing(null)}>{t('common.close')}</Button>
          <Button variant="primary" onClick={() => { const record = viewing; setViewing(null); void act('recalculate', record); }} disabled={!viewing.evaluationScenario}>{t('saved.actions.recalculate')}</Button></DialogFooter>
      </DialogContent>}
    </Dialog>

    <Dialog open={recalculation !== null} onOpenChange={(open) => { if (!open) setRecalculation(null); }}>
      {recalculation && <DialogContent>
        <DialogHeader><DialogTitle>{t('saved.recalc.title')}</DialogTitle><DialogDescription>{t('saved.recalc.description')}</DialogDescription></DialogHeader>
        <dl className="grid grid-cols-2 gap-2 text-small-text tabular-nums">
          <dt>{t('saved.recalc.previous')}</dt><dd className="font-bold">{money(recalculation.previousContributionSen)}</dd>
          <dt>{t('saved.recalc.current')}</dt><dd className="font-bold">{money(recalculation.currentContributionSen)}</dd>
        </dl>
        {recalculation.status !== 'calculated' && <InlineAlert kind="warning" message={t('saved.recalc.notCalculated')} />}
        <p className="text-caption text-muted-foreground">{t('saved.recalc.priceUnchanged')}</p>
        <DialogFooter><Button onClick={() => setRecalculation(null)}>{t('common.close')}</Button></DialogFooter>
      </DialogContent>}
    </Dialog>

    <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
      <AlertDialogContent>
        <AlertDialogTitle>{t('saved.delete.title')}</AlertDialogTitle>
        <AlertDialogDescription>{t('saved.delete.description', { name: deleting?.campaignName ?? '' })}</AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2"><AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel><AlertDialogAction onClick={() => void confirmDelete()}>{t('common.delete')}</AlertDialogAction></div>
      </AlertDialogContent>
    </AlertDialog>

    <AlertDialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
      <AlertDialogContent>
        <AlertDialogTitle>{t('saved.edit.title')}</AlertDialogTitle>
        <AlertDialogDescription>{t('saved.edit.description')}</AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2"><AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel><AlertDialogAction onClick={() => { if (editing) edit(editing); }}>{t('saved.edit.confirm')}</AlertDialogAction></div>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}

function SavedPromotionCard({ record, report, typeName, onAction }: { record: SavedPromotion; report: FreshnessReport; typeName: (id: string) => string; onAction: (action: CardAction) => void }): JSX.Element {
  const { t } = useTranslation('common');
  const snapshot = record.financialSnapshot;
  const actions = CARD_ACTIONS.filter((action) => record.status === 'archived' ? action.id !== 'archive' && action.id !== 'poster' : action.id !== 'restore')
    .filter((action) => action.id !== 'recalculate' || record.evaluationScenario !== null);
  return <Card variant="cream-light" padding="md" className="flex min-w-0 flex-col gap-3" data-testid="saved-card">
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="break-words text-card-heading">{record.campaignName}</h2>
        <p className="break-words text-caption text-muted-foreground">{record.promotionBlocks.map((block) => typeName(block.promotionId)).join(' + ') || t('saved.noBlocks')}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="icon" size="icon" aria-label={t('saved.actionsLabel', { name: record.campaignName })}><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {actions.map(({ id, icon: Icon, separated }) => <div key={id}>
            {separated && <DropdownMenuSeparator />}
            <DropdownMenuItem onSelect={() => onAction(id)} className={id === 'delete' ? 'text-feedback-error' : undefined}><Icon aria-hidden />{t(`saved.actions.${id}`)}</DropdownMenuItem>
          </div>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <div className="flex flex-wrap gap-2">
      <span className={cn('rounded-[var(--radius-badge)] px-2.5 py-1 text-caption font-bold', STATUS_STYLE[record.status])}>{t(`saved.status.${record.status}`)}</span>
      <span className={cn('rounded-[var(--radius-badge)] px-2.5 py-1 text-caption font-bold', FRESHNESS_STYLE[report.freshness])}>{t(`saved.freshness.${report.freshness}`)}</span>
    </div>
    <p className="break-words text-small-text">{record.productSnapshots.map((product) => product.name).join(', ') || '—'}</p>
    <dl className="grid min-w-0 grid-cols-1 gap-2 text-small-text min-[360px]:grid-cols-3">
      <div className="min-w-0"><dt className="text-caption text-muted-foreground">{t('saved.fields.price')}</dt><dd className="font-bold tabular-nums">{snapshot?.status === 'calculated' ? money(snapshot.revenueSen) : '—'}</dd></div>
      <div className="min-w-0"><dt className="text-caption text-muted-foreground">{t('saved.fields.lastContribution')}</dt><dd className="font-bold tabular-nums">{snapshot ? money(snapshot.contributionSen) : '—'}</dd></div>
      <div className="min-w-0"><dt className="text-caption text-muted-foreground">{t('saved.fields.lastMargin')}</dt><dd className="font-bold tabular-nums">{snapshot ? margin(snapshot.contributionMarginBps) : '—'}</dd></div>
    </dl>
    <p className="text-caption text-muted-foreground">
      {record.campaignPeriod ? `${t('saved.fields.period')}: ${record.campaignPeriod.start} – ${record.campaignPeriod.end} · ` : ''}
      {t('saved.fields.updated')}: {new Date(record.updatedAt).toLocaleDateString()}
    </p>
  </Card>;
}

function SavedPromotionDetail({ record, report, typeName }: { record: SavedPromotion; report: FreshnessReport; typeName: (id: string) => string }): JSX.Element {
  const { t } = useTranslation('common');
  const snapshot = record.financialSnapshot;
  return <div className="flex min-w-0 flex-col gap-3 text-small-text">
    <p>{record.promotionBlocks.map((block) => typeName(block.promotionId)).join(' + ') || t('saved.noBlocks')}</p>
    <p className="text-muted-foreground">{t(`saved.source.${record.recommendationSource}`)}</p>
    {snapshot ? <div className="rounded-[var(--radius-card-sm)] bg-brand-cream p-3">
      <p className="font-semibold">{t('saved.snapshot.title', { date: record.financialSnapshotTimestamp ? new Date(record.financialSnapshotTimestamp).toLocaleString() : '—' })}</p>
      <dl className="mt-2 grid grid-cols-2 gap-1 tabular-nums">
        <dt>{t('saved.fields.price')}</dt><dd>{money(snapshot.revenueSen)}</dd>
        <dt>{t('saved.fields.totalCost')}</dt><dd>{money(snapshot.totalVariableCostSen)}</dd>
        <dt>{t('saved.fields.contribution')}</dt><dd>{money(snapshot.contributionSen)}</dd>
        <dt>{t('saved.fields.margin')}</dt><dd>{margin(snapshot.contributionMarginBps)}</dd>
      </dl>
      <p className="mt-2 text-caption text-muted-foreground">{t('saved.snapshot.note')}</p>
    </div> : <p className="text-muted-foreground">{t('saved.freshness.not_calculated')}</p>}
    {report.changed.length > 0 && <InlineAlert kind="warning" message={`${t('saved.changedProducts')}: ${report.changed.map((item) => `${item.name} (${t('saved.fields.cost')} ${money(item.previousCostSen)} → ${money(item.currentCostSen)}, ${t('saved.fields.sellingPrice')} ${money(item.previousPriceSen)} → ${money(item.currentPriceSen)})`).join('; ')}`} />}
    {report.missing.length > 0 && <InlineAlert kind="error" message={`${t('saved.missingProducts')}: ${report.missing.map((item) => item.name).join(', ')}`} />}
    {report.archived.length > 0 && <InlineAlert kind="error" message={`${t('saved.archivedProducts')}: ${report.archived.map((item) => item.name).join(', ')}`} />}
  </div>;
}
