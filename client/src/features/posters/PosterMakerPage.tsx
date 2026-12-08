import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, ImagePlus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/navigation/headers';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox, Slider, Switch } from '@/components/ui/controls';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InlineAlert } from '@/components/feedback';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import { formatMoney } from '@/utils/money';
import { cn } from '@/lib/utils';
import { useAllProducts } from '@/features/products/hooks/useProducts';
import type { SavedPromotion } from '@/features/saved-promotions/saved-promotion.schema';
import { checkFreshness, savedPromotionsRepository, useSavedPromotions } from '@/features/saved-promotions/saved-promotions.repository';
import { POSTER_FORMATS, POSTER_PALETTES, POSTER_TEMPLATES, formatById, templateById, type PosterContent, type PosterPalette, type PosterSettings } from './poster.schema';
import { calculatePreviewScale, canvasMeasure, drawPlan, planPoster, type PosterImage, type PosterPlan } from './poster-renderer';
import { PosterAssetError, posterAssetsRepository, prepareImage } from './poster-assets.repository';
import {
  EMPTY_CONTENT, PosterExportError, contentFromPromotion, defaultSettings, deriveOffer, downloadBlob, exportPosterBlob,
  financialTermsEdited, getBuilderPosterSource, posterFilename, posterPreferences, referencedAssetIds, validatePosterConfiguration,
  type PosterLabels,
} from './poster.service';

type Source = { kind: 'saved'; id: string } | { kind: 'builder' } | { kind: 'manual' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLOUR_FIELDS = ['background', 'text', 'accent', 'pricePanel'] as const;
const TEXT_FIELDS = ['businessName', 'headline', 'description', 'price', 'originalPrice', 'savings', 'dates', 'cta', 'contact'] as const;
const LONG_FIELDS = new Set<string>(['description']);
const COPY_PICKS = ['title', 'shortDescription', 'customerFacingCopy', 'callToAction', 'offerConditions'] as const;

let measureContext: CanvasRenderingContext2D | null | undefined;
function measurer() {
  if (measureContext === undefined) measureContext = document.createElement('canvas').getContext('2d');
  return measureContext ? canvasMeasure(measureContext) : null;
}

/** /app/poster — template-based poster editor with full-resolution PNG/JPG export. */
export default function PosterMakerPage(): JSX.Element {
  const { t } = useTranslation('common');
  const locale = useUiStore((state) => state.locale);
  const businessName = useWorkspaceStore((state) => state.workspace.businessName);
  const [params, setParams] = useSearchParams();
  const saved = useSavedPromotions();
  const { products } = useAllProducts();
  const records = useMemo(() => saved.status === 'ready' ? saved.items.filter((item) => item.status !== 'archived') : [], [saved]);
  const builderRecord = getBuilderPosterSource();

  const labels: PosterLabels = useMemo(() => ({
    savingsPrefix: t('poster.labels.savings'), defaultCta: t('poster.labels.cta'),
    dateRange: (start, end) => {
      const format = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(locale === 'zh' ? 'zh-CN' : locale === 'en' ? 'en-MY' : 'ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${format(start)} – ${format(end)}`;
    },
  }), [t, locale]);

  const requested = params.get('promotionId');
  const invalidRequest = requested !== null && (!UUID.test(requested) || (saved.status === 'ready' && !records.some((item) => item.id === requested)));
  const initialSource: Source = requested && !invalidRequest ? { kind: 'saved', id: requested } : params.get('source') === 'builder' && builderRecord ? { kind: 'builder' } : { kind: 'manual' };
  const [source, setSource] = useState<Source>(initialSource);
  const record: SavedPromotion | null = source.kind === 'saved' ? records.find((item) => item.id === source.id) ?? null : source.kind === 'builder' ? builderRecord : null;

  const [settings, setSettings] = useState<PosterSettings | null>(null);
  const [images, setImages] = useState<Array<PosterImage | null>>([]);
  const [sessionOnlyPhotos, setSessionOnlyPhotos] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [exportType, setExportType] = useState<'png' | 'jpeg'>(() => posterPreferences.read()?.exportType ?? 'png');
  const [quality, setQuality] = useState(0.92);
  const [exporting, setExporting] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const loadedKey = useRef('');

  useEffect(() => {
    let cancelled = false;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => { if (!cancelled) setFontsReady(true); });
    return () => { cancelled = true; };
  }, []);

  // Load settings once per source (merchant text is never overwritten by later language changes).
  useEffect(() => {
    const key = source.kind === 'saved' ? `saved:${source.id}` : source.kind;
    if (loadedKey.current === key || (source.kind === 'saved' && !record)) return;
    loadedKey.current = key;
    const preferences = posterPreferences.read();
    let next: PosterSettings;
    if (record) {
      const recommended = POSTER_TEMPLATES.find((template) => template.templateId !== 'T08' && template.supportedPromotionIds.includes(record.promotionBlocks[0]?.promotionId ?? ''));
      next = record.posterSettings ?? { ...defaultSettings(preferences, contentFromPromotion(record, businessName, labels)), ...(recommended ? { templateId: recommended.templateId, colors: recommended.defaultPalette, paletteId: 'template' as const } : {}) };
    } else next = preferences?.manualDraft ?? defaultSettings(preferences, { ...EMPTY_CONTENT, businessName: businessName.slice(0, 80), cta: labels.defaultCta });
    setSettings(next);
    setReviewed(false);
    setImages([]);
    let cancelled = false;
    void Promise.all(next.photos.map((photo) => posterAssetsRepository.loadImage(photo.assetId).catch(() => null))).then((loaded) => {
      if (!cancelled) setImages(loaded);
    });
    return () => { cancelled = true; };
  }, [source, record, businessName, labels]);

  const update = useCallback((patch: Partial<PosterSettings> | ((current: PosterSettings) => Partial<PosterSettings>)) => {
    setReviewed(false);
    setSettings((current) => current ? { ...current, ...(typeof patch === 'function' ? patch(current) : patch), updatedAt: new Date().toISOString() } : current);
  }, []);
  const setContent = (patch: Partial<PosterContent>) => update((current) => ({ content: { ...current.content, ...patch } }));

  const plan: PosterPlan | null = useMemo(() => {
    const measure = measurer();
    return settings && measure ? planPoster(settings, settings.photos.length, measure) : null;
    // fontsReady re-measures once local fonts finish loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, fontsReady]);

  const linked = record !== null;
  const offer = record ? deriveOffer(record, labels) : null;
  const report = source.kind === 'saved' && record ? checkFreshness(record, products) : null;
  const stale = Boolean(report && report.freshness !== 'current');
  const issues = settings ? validatePosterConfiguration(settings, { linked, offer, stale, overflow: plan?.overflow ?? [] }) : [];
  const blocking = issues.some((issue) => issue.severity === 'error');
  const verified = Boolean(linked && offer && settings && !stale && !financialTermsEdited(settings.content, offer) && record?.financialSnapshot?.status === 'calculated');

  const selectSource = (value: string) => {
    const next: Source = value === 'manual' ? { kind: 'manual' } : value === 'builder' ? { kind: 'builder' } : { kind: 'saved', id: value };
    setSource(next);
    setParams(next.kind === 'saved' ? { promotionId: next.id } : next.kind === 'builder' ? { source: 'builder' } : {}, { replace: true });
  };

  const chooseTemplate = (templateId: string) => {
    const template = templateById(templateId);
    posterPreferences.write({ templateId });
    update((current) => ({ templateId, ...(current.paletteId === 'template' ? { colors: template.defaultPalette } : {}) }));
  };
  const choosePalette = (paletteId: PosterSettings['paletteId']) => {
    posterPreferences.write({ paletteId });
    update((current) => ({ paletteId, colors: paletteId === 'template' ? templateById(current.templateId).defaultPalette : paletteId === 'custom' ? current.colors : POSTER_PALETTES.find((item) => item.id === paletteId)!.colors }));
  };
  const setColour = (field: keyof PosterPalette, value: string) => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(value)) return;
    update((current) => ({ paletteId: 'custom', colors: { ...current.colors, [field]: value.toUpperCase() } }));
  };

  const uploadPhoto = async (file: File | undefined, slot: number) => {
    if (!file || !settings) return;
    try {
      const prepared = await prepareImage(file);
      const stored = await posterAssetsRepository.saveAsset(prepared);
      if (!stored.persisted) setSessionOnlyPhotos(true);
      update((current) => {
        const photos = [...current.photos];
        photos[slot] = { assetId: stored.id, fit: photos[slot]?.fit ?? 'fill', focusX: 0.5, focusY: 0.5 };
        return { photos: photos.filter(Boolean) };
      });
      setImages((current) => { const next = [...current]; next[slot] = prepared.image; return next; });
    } catch (cause) {
      toast.error(t(`poster.errors.${cause instanceof PosterAssetError ? cause.code : 'IMAGE_DECODE_FAILED'}`));
    }
  };
  const removePhoto = (slot: number) => {
    update((current) => ({ photos: current.photos.filter((_, index) => index !== slot) }));
    setImages((current) => current.filter((_, index) => index !== slot));
  };

  const saveSettings = async () => {
    if (!settings) return;
    try {
      if (source.kind === 'saved') savedPromotionsRepository.updateSavedPromotion(source.id, { posterSettings: settings });
      else if (source.kind === 'manual') { if (!posterPreferences.write({ manualDraft: settings })) throw new Error('PREFERENCES_WRITE_FAILED'); }
      else return;
      toast.success(t('poster.toast.settingsSaved'));
      await posterAssetsRepository.cleanupUnreferenced(referencedAssetIds(savedPromotionsRepository.listSavedPromotions(), settings.photos.map((photo) => photo.assetId)));
    } catch { toast.error(t('poster.errors.settingsSaveFailed')); }
  };

  const download = async () => {
    if (!settings || blocking || !reviewed || exporting) return;
    setExporting(true);
    try {
      const blob = await exportPosterBlob(settings, images, exportType, quality);
      downloadBlob(blob, posterFilename(settings.content.headline || record?.campaignName || 'poster', settings, exportType));
      posterPreferences.write({ exportType });
      toast.success(t('poster.toast.downloadStarted'));
    } catch (cause) {
      toast.error(t(`poster.exportErrors.${cause instanceof PosterExportError ? cause.code : 'CANVAS_RENDER_FAILED'}`));
    } finally { setExporting(false); }
  };

  const missingPhotos = settings ? settings.photos.filter((_, slot) => images[slot] === null).length : 0;
  const template = settings ? templateById(settings.templateId) : null;
  const format = settings ? formatById(settings.formatId) : null;
  const snapshot = record?.financialSnapshot ?? null;

  return <div className="flex min-w-0 flex-col gap-5 pb-4">
    <PageHeader title={t('poster.title')} description={t('poster.description')} />
    {invalidRequest && <InlineAlert kind="warning" message={t('poster.invalidPromotion')} />}

    <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]">
      {/* Preview + export (first on mobile, right column on desktop) */}
      <div className="order-first flex min-w-0 flex-col gap-4 lg:order-last lg:sticky lg:top-4 lg:self-start">
        <Card variant="cream" padding="sm" className="min-w-0">
          {settings && plan ? <PosterPreview plan={plan} settings={settings} images={images} label={t('poster.previewLabel', { width: format?.width, height: format?.height })} />
            : <p role="status" className="p-6 text-center text-small-text text-muted-foreground">{settings ? t('poster.previewUnavailable') : t('common.loading')}</p>}
        </Card>
        <p className="text-caption text-muted-foreground">{format && t('poster.exportSize', { width: format.width, height: format.height })}</p>

        <Card variant="cream-light" padding="md" className="gap-3">
          {issues.map((issue, index) => <InlineAlert key={`${issue.code}-${index}`} kind={issue.severity === 'error' ? 'error' : 'warning'}
            message={t(`poster.issues.${issue.code}`, { phrase: 'phrase' in issue ? issue.phrase : '', fields: 'fields' in issue ? issue.fields.map((field) => t(`poster.fields.${field}`)).join(', ') : '' })} />)}
          {missingPhotos > 0 && <InlineAlert kind="error" message={t('poster.missingPhotos', { count: missingPhotos })} />}
          <label className="flex items-start gap-3 text-small-text">
            <Checkbox checked={reviewed} onCheckedChange={(value) => setReviewed(value === true)} aria-label={t('poster.reviewConfirm')} />
            <span>{t('poster.reviewConfirm')}</span>
          </label>
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <Select value={exportType} onValueChange={(value) => setExportType(value as 'png' | 'jpeg')}>
              <SelectTrigger aria-label={t('poster.exportType')}><SelectValue /></SelectTrigger>
              <SelectContent>{(['png', 'jpeg'] as const).map((type) => <SelectItem key={type} value={type}>{t(`poster.types.${type}`)}</SelectItem>)}</SelectContent>
            </Select>
            <Button variant="primary" onClick={() => void download()} disabled={!settings || blocking || !reviewed || missingPhotos > 0} loading={exporting}>
              <Download aria-hidden />{t('poster.download')}
            </Button>
          </div>
          {exportType === 'jpeg' && <div className="flex flex-col gap-2">
            <Label>{t('poster.quality', { value: Math.round(quality * 100) })}</Label>
            <Slider min={60} max={100} step={1} value={[Math.round(quality * 100)]} onValueChange={([value]) => setQuality((value ?? 92) / 100)} aria-label={t('poster.qualityLabel')} />
          </div>}
          <Button variant="outline" onClick={() => void saveSettings()} disabled={!settings || source.kind === 'builder'}><Save aria-hidden />{t('poster.saveSettings')}</Button>
          {source.kind === 'builder' && <p className="text-caption text-muted-foreground">{t('poster.builderSaveHint')}</p>}
          <p className="text-caption text-muted-foreground">{t('poster.downloadNote')}</p>
        </Card>
      </div>

      {/* Editor controls */}
      <div className="flex min-w-0 flex-col gap-4">
        <Card variant="cream-light" padding="md" className="gap-3">
          <Label htmlFor="poster-source">{t('poster.source')}</Label>
          <Select value={source.kind === 'saved' ? source.id : source.kind} onValueChange={selectSource}>
            <SelectTrigger id="poster-source"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">{t('poster.manualSource')}</SelectItem>
              {builderRecord && <SelectItem value="builder">{t('poster.builderSource', { name: builderRecord.campaignName })}</SelectItem>}
              {records.map((item) => <SelectItem key={item.id} value={item.id}>{item.campaignName}</SelectItem>)}
            </SelectContent>
          </Select>
          {linked ? <p className={cn('flex items-center gap-2 text-small-text font-semibold', verified ? 'text-feedback-success' : 'text-feedback-warning')}>
            {verified && <ShieldCheck className="size-4 shrink-0" aria-hidden />}
            {t(verified ? 'poster.verified' : 'poster.revalidate')}
          </p> : <p className="text-small-text text-muted-foreground">{t('poster.manualNotice')}</p>}
          {linked && !verified && <Button asChild variant="ghost" size="sm" className="w-fit"><Link to={source.kind === 'saved' ? '/app/saved' : '/app/builder'}>{t('poster.backToBuilder')}</Link></Button>}
          {saved.status === 'error' && <InlineAlert kind="error" message={t(`saved.errors.${saved.code}`)} />}
        </Card>

        {snapshot && <Card variant="navy" padding="md" className="gap-2" aria-label={t('poster.privateSummary')}>
          <p className="text-small-heading">{t('poster.privateSummary')}</p>
          <dl className="grid grid-cols-2 gap-1 text-small-text tabular-nums">
            <dt>{t('saved.fields.totalCost')}</dt><dd>{snapshot.totalVariableCostSen === null ? '—' : formatMoney(snapshot.totalVariableCostSen)}</dd>
            <dt>{t('saved.fields.contribution')}</dt><dd>{snapshot.contributionSen === null ? '—' : formatMoney(snapshot.contributionSen)}</dd>
            <dt>{t('saved.fields.margin')}</dt><dd>{snapshot.contributionMarginBps === null ? '—' : `${(snapshot.contributionMarginBps / 100).toFixed(2)}%`}</dd>
          </dl>
          <p className="text-caption opacity-80">{t('poster.privateNote')}</p>
          {report && report.freshness !== 'current' && <p className="text-caption font-semibold text-brand-secondary">{t(`saved.freshness.${report.freshness}`)}</p>}
        </Card>}

        {settings && template && <Accordion type="multiple" defaultValue={['template', 'content']} className="min-w-0">
          <AccordionItem value="template">
            <AccordionTrigger>{t('poster.sections.template')}</AccordionTrigger>
            <AccordionContent>
              <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {POSTER_TEMPLATES.map((item) => <button key={item.templateId} type="button" onClick={() => chooseTemplate(item.templateId)} aria-pressed={settings.templateId === item.templateId}
                  className={cn('flex min-w-0 flex-col gap-2 rounded-[var(--radius-card-sm)] border-2 p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', settings.templateId === item.templateId ? 'border-brand-primary' : 'border-transparent bg-card')}>
                  <span className="flex h-12 w-full overflow-hidden rounded-lg" aria-hidden>
                    {COLOUR_FIELDS.map((field) => <span key={field} className="flex-1" style={{ background: item.defaultPalette[field] }} />)}
                  </span>
                  <span className="break-words text-caption font-bold">{item.localizedName[locale]}</span>
                </button>)}
              </div>
              <p className="mt-2 text-caption text-muted-foreground">{template.localizedDescription[locale]}</p>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="format">
            <AccordionTrigger>{t('poster.sections.format')}</AccordionTrigger>
            <AccordionContent>
              <div className="grid min-w-0 grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                {POSTER_FORMATS.filter((item) => template.supportedFormats.includes(item.id)).map((item) => <Button key={item.id} variant={settings.formatId === item.id ? 'primary' : 'outline'} size="sm" className="h-auto min-h-9 whitespace-normal py-2"
                  onClick={() => { posterPreferences.write({ formatId: item.id }); update({ formatId: item.id }); }} aria-pressed={settings.formatId === item.id}>
                  {t(`poster.formats.${item.labelKey}`)} · {item.width}×{item.height}
                </Button>)}
              </div>
              {settings.formatId === 'a4_portrait' && <p className="mt-2 text-caption text-muted-foreground">{t('poster.a4Note')}</p>}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="content">
            <AccordionTrigger>{t('poster.sections.content')}</AccordionTrigger>
            <AccordionContent className="flex min-w-0 flex-col gap-3">
              {record?.marketingCopy && <div className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card-sm)] bg-brand-cream p-3">
                <p className="text-small-text font-semibold">{t(record.recommendationSource === 'ai_assisted' ? 'poster.aiCopy' : 'poster.savedCopy')}</p>
                <div className="flex flex-wrap gap-2">
                  {COPY_PICKS.map((pick) => <Button key={pick} size="sm" variant="outline" onClick={() => {
                    const copy = record.marketingCopy!;
                    if (pick === 'title') setContent({ headline: copy.title });
                    if (pick === 'shortDescription') setContent({ description: copy.shortDescription });
                    if (pick === 'customerFacingCopy') setContent({ description: copy.customerFacingCopy.slice(0, 300) });
                    if (pick === 'callToAction') setContent({ cta: copy.callToAction.slice(0, 80) });
                    if (pick === 'offerConditions') setContent({ conditions: copy.offerConditions.slice(0, 6) });
                  }}>{t(`poster.copyPicks.${pick}`)}</Button>)}
                </div>
              </div>}
              {TEXT_FIELDS.map((field) => <div key={field} className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor={`poster-${field}`}>{t(`poster.fields.${field}`)}</Label>
                {LONG_FIELDS.has(field)
                  ? <Textarea id={`poster-${field}`} maxLength={300} value={settings.content[field]} onChange={(event) => setContent({ [field]: event.target.value } as Partial<PosterContent>)} />
                  : <Input id={`poster-${field}`} maxLength={field === 'headline' ? 120 : field === 'contact' ? 100 : 80} value={settings.content[field]} onChange={(event) => setContent({ [field]: event.target.value } as Partial<PosterContent>)} />}
              </div>)}
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="poster-products">{t('poster.fields.productNames')}</Label>
                <Textarea id="poster-products" value={settings.content.productNames.join('\n')} onChange={(event) => setContent({ productNames: event.target.value.split('\n').slice(0, 8).map((line) => line.slice(0, 100)) })} />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="poster-conditions">{t('poster.fields.conditions')}</Label>
                <Textarea id="poster-conditions" value={settings.content.conditions.join('\n')} onChange={(event) => setContent({ conditions: event.target.value.split('\n').slice(0, 6).map((line) => line.slice(0, 200)) })} />
                <p className="text-caption text-muted-foreground">{t('poster.onePerLine')}</p>
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="colours">
            <AccordionTrigger>{t('poster.sections.colours')}</AccordionTrigger>
            <AccordionContent className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {[{ id: 'template' as const, labelKey: 'template' }, ...POSTER_PALETTES, { id: 'custom' as const, labelKey: 'custom' }].map((palette) => <Button key={palette.id} size="sm" variant={settings.paletteId === palette.id ? 'primary' : 'outline'} onClick={() => choosePalette(palette.id)}>
                  {t(`poster.palettes.${palette.labelKey}`)}
                </Button>)}
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                {COLOUR_FIELDS.map((field) => <div key={field} className="flex min-w-0 items-center gap-2">
                  <input type="color" value={settings.colors[field]} onChange={(event) => setColour(field, event.target.value)} aria-label={t(`poster.colours.${field}`)} className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-card" />
                  <div className="flex min-w-0 flex-col"><span className="text-caption font-semibold">{t(`poster.colours.${field}`)}</span>
                    <Input defaultValue={settings.colors[field]} key={settings.colors[field]} maxLength={7} onBlur={(event) => setColour(field, event.target.value)} aria-label={t('poster.hexLabel', { field: t(`poster.colours.${field}`) })} className="h-9" /></div>
                </div>)}
              </div>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="typography">
            <AccordionTrigger>{t('poster.sections.typography')}</AccordionTrigger>
            <AccordionContent className="flex min-w-0 flex-col gap-4">
              {(['headlineScale', 'bodyScale'] as const).map((key) => <div key={key} className="flex flex-col gap-2">
                <Label>{t(`poster.typography.${key}`, { value: Math.round(settings.typography[key] * 100) })}</Label>
                <Slider min={key === 'headlineScale' ? 70 : 80} max={130} step={5} value={[Math.round(settings.typography[key] * 100)]} aria-label={t(`poster.typography.${key}Label`)}
                  onValueChange={([value]) => update((current) => ({ typography: { ...current.typography, [key]: (value ?? 100) / 100 } }))} />
              </div>)}
              <div className="flex flex-wrap gap-2">
                {(['left', 'center'] as const).map((align) => <Button key={align} size="sm" variant={settings.typography.align === align ? 'primary' : 'outline'} onClick={() => { posterPreferences.write({ align }); update((current) => ({ typography: { ...current.typography, align } })); }}>{t(`poster.typography.${align}`)}</Button>)}
                {([700, 800] as const).map((weight) => <Button key={weight} size="sm" variant={settings.typography.weight === weight ? 'primary' : 'outline'} onClick={() => update((current) => ({ typography: { ...current.typography, weight } }))}>{t(`poster.typography.weight${weight}`)}</Button>)}
              </div>
              <label className="flex items-center gap-3 text-small-text"><Switch checked={settings.typography.uppercase} onCheckedChange={(uppercase) => update((current) => ({ typography: { ...current.typography, uppercase } }))} />{t('poster.typography.uppercase')}</label>
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="photos">
            <AccordionTrigger>{t('poster.sections.photos')}</AccordionTrigger>
            <AccordionContent className="flex min-w-0 flex-col gap-3">
              {template.photoSlotCount === 0 ? <p className="text-small-text text-muted-foreground">{t('poster.noPhotoSlots')}</p> : <>
                <p className="text-caption text-muted-foreground">{t('poster.photoRules')}</p>
                {sessionOnlyPhotos && <InlineAlert kind="warning" message={t('poster.sessionOnlyPhotos')} />}
                {Array.from({ length: template.photoSlotCount }).map((_, slot) => {
                  const photo = settings.photos[slot];
                  if (!photo && slot > settings.photos.length) return null;
                  return <div key={slot} className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-card-sm)] bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-small-text font-semibold">{t('poster.photoSlot', { index: slot + 1 })}</span>
                      {photo && images[slot] === null && <span className="text-caption text-feedback-error">{t('poster.photoMissing')}</span>}
                      <label className="ml-auto">
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void uploadPhoto(event.target.files?.[0], slot); event.target.value = ''; }} />
                        <span className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] border border-foreground px-4 text-sm font-semibold"><ImagePlus className="size-4" aria-hidden />{t(photo ? 'poster.replacePhoto' : 'poster.addPhoto')}</span>
                      </label>
                      {photo && <Button size="icon-sm" variant="ghost" aria-label={t('poster.removePhoto')} onClick={() => removePhoto(slot)}><Trash2 aria-hidden /></Button>}
                    </div>
                    {photo && <>
                      <div className="flex gap-2">{(['fit', 'fill'] as const).map((fit) => <Button key={fit} size="sm" variant={photo.fit === fit ? 'primary' : 'outline'}
                        onClick={() => update((current) => ({ photos: current.photos.map((item, index) => index === slot ? { ...item, fit } : item) }))}>{t(`poster.fit.${fit}`)}</Button>)}</div>
                      {photo.fit === 'fill' && (['focusX', 'focusY'] as const).map((axis) => <div key={axis} className="flex flex-col gap-1.5">
                        <Label>{t(`poster.${axis}`)}</Label>
                        <Slider min={0} max={100} step={5} value={[Math.round(photo[axis] * 100)]} aria-label={t(`poster.${axis}`)}
                          onValueChange={([value]) => update((current) => ({ photos: current.photos.map((item, index) => index === slot ? { ...item, [axis]: (value ?? 50) / 100 } : item) }))} />
                      </div>)}
                    </>}
                  </div>;
                })}
              </>}
            </AccordionContent>
          </AccordionItem>
        </Accordion>}
      </div>
    </div>
  </div>;
}

/** Scaled live preview; draws the same plan as export into a canvas sized to the workspace. */
function PosterPreview({ plan, settings, images, label }: { plan: PosterPlan; settings: PosterSettings; images: Array<PosterImage | null>; label: string }): JSX.Element {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const measure = () => setBox({ width: element.clientWidth, height: Math.max(240, Math.round(window.innerHeight * 0.62)) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = calculatePreviewScale(plan.width, plan.height, box.width, box.height);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || scale <= 0) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(plan.width * scale * ratio);
    canvas.height = Math.round(plan.height * scale * ratio);
    drawPlan(ctx, plan, settings, images, scale * ratio);
  }, [plan, settings, images, scale]);

  return <div ref={boxRef} className="flex w-full min-w-0 justify-center">
    <canvas ref={canvasRef} role="img" aria-label={label} data-testid="poster-preview"
      style={{ width: Math.round(plan.width * scale), height: Math.round(plan.height * scale) }} className="max-w-full rounded-lg shadow-[var(--shadow-level-1)]" />
  </div>;
}
