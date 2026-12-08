import { STORAGE_KEYS, readVersioned, writeVersioned } from '@/services/storage.service';
import type { SavedPromotion } from '@/features/saved-promotions/saved-promotion.schema';
import { calculatePreviewScale, canvasMeasure, contrastRatio, drawPlan, planPoster, type PosterImage } from './poster-renderer';
import {
  POSTER_TEMPLATES, formatById, posterPreferencesSchema, templateById,
  type PosterContent, type PosterPreferences, type PosterSettings,
} from './poster.schema';

export { calculatePreviewScale };

/** Customer-facing money text (no internal figures ever pass through here). */
export function posterMoney(sen: number): string {
  return `RM${(sen / 100).toFixed(2)}`;
}

export interface PosterLabels { savingsPrefix: string; defaultCta: string; dateRange: (start: string, end: string) => string }

export interface DerivedOffer { price: string; originalPrice: string; savings: string }

/** Offer figures a linked poster may show, derived only from a calculated snapshot. */
export function deriveOffer(record: Pick<SavedPromotion, 'financialSnapshot'>, labels: PosterLabels): DerivedOffer {
  const snapshot = record.financialSnapshot;
  if (snapshot?.status !== 'calculated' || snapshot.revenueSen === null) return { price: '', originalPrice: '', savings: '' };
  const genuineOriginal = snapshot.normalMerchandiseValueSen !== null && snapshot.normalMerchandiseValueSen > snapshot.revenueSen;
  const savings = snapshot.customerSavingsSen !== null && snapshot.customerSavingsSen > 0 ? snapshot.customerSavingsSen : null;
  return {
    price: posterMoney(snapshot.revenueSen),
    originalPrice: genuineOriginal ? posterMoney(snapshot.normalMerchandiseValueSen!) : '',
    savings: savings === null ? '' : `${labels.savingsPrefix} ${posterMoney(savings)}`,
  };
}

/** Customer-facing content from a saved promotion; costs, contribution and margins are never read. */
export function contentFromPromotion(record: SavedPromotion, businessName: string, labels: PosterLabels): PosterContent {
  const copy = record.marketingCopy;
  const offer = deriveOffer(record, labels);
  return {
    businessName: businessName.slice(0, 80),
    headline: (copy?.title || record.campaignName).slice(0, 120),
    description: (copy?.customerFacingCopy || copy?.shortDescription || record.campaignDescription).slice(0, 300),
    productNames: record.productSnapshots.map((product) => product.name).slice(0, 8),
    ...offer,
    dates: record.campaignPeriod ? labels.dateRange(record.campaignPeriod.start, record.campaignPeriod.end).slice(0, 80) : '',
    conditions: (copy?.offerConditions ?? []).slice(0, 6),
    cta: (copy?.callToAction || labels.defaultCta).slice(0, 80),
    contact: '',
  };
}

export function financialTermsEdited(content: PosterContent, offer: DerivedOffer): boolean {
  return content.price !== offer.price || content.originalPrice !== offer.originalPrice || content.savings !== offer.savings;
}

export function defaultSettings(preferences: PosterPreferences | null, content: PosterContent): PosterSettings {
  const template = templateById(preferences?.templateId ?? POSTER_TEMPLATES[0]!.templateId);
  return {
    schemaVersion: 1, templateId: template.templateId, formatId: preferences?.formatId ?? 'ig_portrait',
    paletteId: 'template', colors: template.defaultPalette, content,
    typography: { headlineScale: 1, bodyScale: 1, align: preferences?.align ?? 'left', weight: 800, uppercase: false },
    photos: [], updatedAt: new Date().toISOString(),
  };
}

export const EMPTY_CONTENT: PosterContent = { businessName: '', headline: '', description: '', productNames: [], price: '', originalPrice: '', savings: '', dates: '', conditions: [], cta: '', contact: '' };

/* ── validation ─────────────────────────────────────────────────────── */

export type PosterIssue =
  | { code: 'HEADLINE_REQUIRED' | 'LOW_CONTRAST' | 'UNVERIFIED_PRICE' | 'UNVERIFIED_ORIGINAL_PRICE' | 'FINANCIAL_TERMS_EDITED' | 'STALE_FINANCIALS'; severity: 'error' | 'warning' }
  | { code: 'TEXT_OVERFLOW'; severity: 'error'; fields: Array<keyof PosterContent> }
  | { code: 'CLAIM_REVIEW'; severity: 'warning'; phrase: string };

/**
 * Heuristic checks only. Simple text rules cannot detect every misleading claim,
 * so export still requires the merchant's explicit review.
 */
const RISKY_PHRASES = [/stok terhad|limited stock|库存有限|限量/i, /dijamin|guarantee|保证/i, /\b\d{1,2}:\d{2}:\d{2}\b|countdown|kira detik|倒计时/i, /testimoni|testimonial|好评/i, /\b\d{1,2}\s?% ?(off|diskaun)|折/i];

export function validatePosterConfiguration(settings: PosterSettings, context: { linked: boolean; offer: DerivedOffer | null; stale: boolean; overflow: Array<keyof PosterContent> }): PosterIssue[] {
  const issues: PosterIssue[] = [];
  const { content, colors } = settings;
  if (!content.headline.trim()) issues.push({ code: 'HEADLINE_REQUIRED', severity: 'error' });
  if (context.overflow.length) issues.push({ code: 'TEXT_OVERFLOW', severity: 'error', fields: context.overflow });
  if (contrastRatio(colors.text, colors.background) < 4.5) issues.push({ code: 'LOW_CONTRAST', severity: 'warning' });
  if (context.linked && context.offer && financialTermsEdited(content, context.offer)) issues.push({ code: 'FINANCIAL_TERMS_EDITED', severity: 'warning' });
  if (context.linked && context.stale) issues.push({ code: 'STALE_FINANCIALS', severity: 'warning' });
  if (!context.linked && content.price.trim()) issues.push({ code: 'UNVERIFIED_PRICE', severity: 'warning' });
  if (!context.linked && content.originalPrice.trim()) issues.push({ code: 'UNVERIFIED_ORIGINAL_PRICE', severity: 'warning' });
  const text = [content.headline, content.description, content.cta, ...content.conditions].join(' ');
  RISKY_PHRASES.forEach((pattern) => { const match = text.match(pattern); if (match) issues.push({ code: 'CLAIM_REVIEW', severity: 'warning', phrase: match[0] }); });
  return issues;
}

/* ── export ─────────────────────────────────────────────────────────── */

export function posterFilename(name: string, settings: PosterSettings, type: 'png' | 'jpeg'): string {
  const { width, height } = formatById(settings.formatId);
  const slug = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'poster';
  return `jual-lah-promo-${slug}-${width}x${height}.${type === 'png' ? 'png' : 'jpg'}`;
}

export class PosterExportError extends Error {
  constructor(readonly code: 'INVALID_CONFIGURATION' | 'MISSING_IMAGE' | 'FONT_UNAVAILABLE' | 'CANVAS_UNAVAILABLE' | 'CANVAS_RENDER_FAILED' | 'BLOB_FAILED' | 'DOWNLOAD_UNSUPPORTED') {
    super(code);
  }
}

async function ensureFonts(): Promise<void> {
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts?.load) return;
  try {
    await Promise.all([fonts.load('800 40px "Plus Jakarta Sans Variable"'), fonts.load('500 40px "Plus Jakarta Sans Variable"')]);
    await fonts.ready;
  } catch { throw new PosterExportError('FONT_UNAVAILABLE'); }
}

/** Renders at the exact export size and returns a non-empty image blob. */
export async function exportPosterBlob(settings: PosterSettings, images: Array<PosterImage | null>, type: 'png' | 'jpeg', quality = 0.92): Promise<Blob> {
  if (settings.photos.some((_, slot) => !images[slot])) throw new PosterExportError('MISSING_IMAGE');
  await ensureFonts();
  const { width, height } = formatById(settings.formatId);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PosterExportError('CANVAS_UNAVAILABLE');
  const plan = planPoster(settings, settings.photos.length, canvasMeasure(ctx));
  if (plan.overflow.length || !settings.content.headline.trim()) throw new PosterExportError('INVALID_CONFIGURATION');
  try { drawPlan(ctx, plan, settings, images); } catch { throw new PosterExportError('CANVAS_RENDER_FAILED'); }
  const blob = await new Promise<Blob | null>((resolve) => {
    try { canvas.toBlob(resolve, type === 'png' ? 'image/png' : 'image/jpeg', quality); } catch { resolve(null); }
  });
  canvas.width = 0;
  canvas.height = 0;
  if (!blob || blob.size === 0) throw new PosterExportError('BLOB_FAILED');
  return blob;
}

export const exportPosterAsPng = (settings: PosterSettings, images: Array<PosterImage | null>) => exportPosterBlob(settings, images, 'png');
export const exportPosterAsJpeg = (settings: PosterSettings, images: Array<PosterImage | null>, quality = 0.92) => exportPosterBlob(settings, images, 'jpeg', quality);

/** Starts a browser download; does not (and cannot) confirm the OS saved the file. */
export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof URL.createObjectURL !== 'function' || !('download' in HTMLAnchorElement.prototype)) throw new PosterExportError('DOWNLOAD_UNSUPPORTED');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── preferences ────────────────────────────────────────────────────── */

export const posterPreferences = {
  read(): PosterPreferences | null {
    const result = readVersioned(STORAGE_KEYS.posterPreferences, posterPreferencesSchema);
    return result.status === 'ok' ? result.data : null;
  },
  write(patch: Partial<PosterPreferences>): boolean {
    const current = this.read() ?? { templateId: 'T01', formatId: 'ig_portrait', paletteId: 'template', exportType: 'png', align: 'left', manualDraft: null } satisfies PosterPreferences;
    const next = posterPreferencesSchema.safeParse({ ...current, ...patch });
    return next.success && writeVersioned(STORAGE_KEYS.posterPreferences, next.data);
  },
};

/* ── transient builder source & asset references ────────────────────── */

let builderSource: SavedPromotion | null = null;
/** Unsaved, validated builder configuration handed to the Poster Maker for this session only. */
export function setBuilderPosterSource(record: SavedPromotion): void { builderSource = record; }
export function getBuilderPosterSource(): SavedPromotion | null { return builderSource; }

/** Every photo id still referenced by saved promotions, the manual draft or the open editor. */
export function referencedAssetIds(records: readonly SavedPromotion[], extra: readonly string[] = []): Set<string> {
  const manual = posterPreferences.read()?.manualDraft?.photos ?? [];
  return new Set([...records.flatMap((record) => record.posterSettings?.photos ?? []), ...manual].map((photo) => photo.assetId).concat(extra));
}
