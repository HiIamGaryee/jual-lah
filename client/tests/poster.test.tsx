import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { STORAGE_KEYS, writeVersioned } from '@/services/storage.service';
import { useWorkspaceStore } from '@/stores/workspace.store';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import { localProductsRepository } from '@/features/products/repositories/local-products.repository';
import { checkFreshness, notifySavedPromotionsChanged, savedPromotionsRepository } from '@/features/saved-promotions/saved-promotions.repository';
import { POSTER_FORMATS, POSTER_TEMPLATES, POSTER_TEMPLATE_DATASET, type PosterSettings } from '@/features/posters/poster.schema';
import { calculatePreviewScale, contrastRatio, planPoster, readableInk, wrapText, type Measure } from '@/features/posters/poster-renderer';
import { MAX_IMAGE_BYTES, PosterAssetError, posterAssetsRepository, prepareImage } from '@/features/posters/poster-assets.repository';
import {
  EMPTY_CONTENT, PosterExportError, contentFromPromotion, defaultSettings, deriveOffer, downloadBlob, exportPosterBlob,
  posterFilename, posterPreferences, validatePosterConfiguration, type PosterLabels,
} from '@/features/posters/poster.service';
import PosterMakerPage from '@/features/posters/PosterMakerPage';
import { saveCombo } from './fixtures/step13.fixture';

const dataset = JSON.parse(readFileSync(resolve(__dirname, '../../shared/promotions.json'), 'utf8'));
vi.mock('@/features/promotions/services/promotion-knowledge.service', () => ({
  fetchPromotionLibrary: vi.fn(async () => ({ promotions: dataset.promotions, meta: { schemaVersion: 1, datasetVersion: '1', promotionCount: 30, categoryIds: [], salesGoalIds: [] } })),
}));

const labels: PosterLabels = { savingsPrefix: 'Jimat', defaultCta: 'Order sekarang!', dateRange: (start, end) => `${start} – ${end}` };
/** Deterministic stand-in for canvas text metrics (CJK glyphs are full width). */
const measure: Measure = (text, size) => [...text].reduce((sum, char) => sum + (char.codePointAt(0)! > 0x2e80 ? size : size * 0.55), 0);
const texts = (settings: PosterSettings, photos = 0) => planPoster(settings, photos, measure).ops.flatMap((op) => op.kind === 'text' ? op.lines : []).join(' | ');

/** Minimal mocked 2D context; records calls so export preparation can be asserted. */
function mockCanvas(options: { blob?: Blob | null; context?: boolean } = {}) {
  const calls: Array<{ type: string; quality?: number; width: number; height: number }> = [];
  const make = () => new Proxy({ font: '10px sans-serif' } as Record<string, unknown>, {
    get(target, prop) {
      if (prop === 'measureText') return (text: string) => ({ width: measure(text, Number(/([\d.]+)px/.exec(String(target.font))?.[1] ?? 10), 700) });
      if (prop in target) return target[prop as string];
      return () => undefined;
    },
    set(target, prop, value) { target[prop as string] = value; return true; },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext() {
    return options.context === false ? null : make() as unknown as CanvasRenderingContext2D;
  } as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, callback: BlobCallback, type?: string, quality?: number) {
    calls.push({ type: type ?? 'image/png', quality, width: this.width, height: this.height });
    callback(options.blob === undefined ? new Blob(['x'], { type }) : options.blob);
  });
  return calls;
}

// jsdom's Blob lacks arrayBuffer(); browsers provide it natively.
if (!Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
    return new Promise<ArrayBuffer>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as ArrayBuffer); reader.readAsArrayBuffer(this); });
  };
}

const pngBytes = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const fakeBitmap = (width: number, height: number) => ({ width, height, close: vi.fn() });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  notifySavedPromotionsChanged();
  const workspace = { ...useWorkspaceStore.getState().workspace, businessName: 'Kedai Boss', preferredLanguage: 'ms' as const, onboardingStatus: 'completed' as const };
  writeVersioned(STORAGE_KEYS.workspace, workspace);
  useWorkspaceStore.setState({ workspace, persistenceStatus: 'saved' });
  useUiStore.getState().setLocale('ms');
  void i18n.changeLanguage('ms');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('poster templates and formats', () => {
  it('defines eight enabled original templates from one canonical dataset', () => {
    expect(POSTER_TEMPLATE_DATASET.schemaVersion).toBe(1);
    expect(POSTER_TEMPLATES.map((template) => template.templateId)).toEqual(['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08']);
    POSTER_TEMPLATES.forEach((template) => {
      expect(template.localizedName.ms && template.localizedName.en && template.localizedName.zh).toBeTruthy();
      expect(template.supportedFormats).toHaveLength(6);
    });
    expect(new Set(POSTER_TEMPLATES.map((template) => template.decorativeVariant)).size).toBe(8);
    expect(POSTER_TEMPLATES.find((template) => template.templateId === 'T05')!.photoSlotCount).toBe(4);
  });

  it('supports the six export presets with exact pixel sizes', () => {
    expect(POSTER_FORMATS.map((format) => [format.id, format.width, format.height])).toEqual([
      ['ig_square', 1080, 1080], ['ig_portrait', 1080, 1350], ['ig_story', 1080, 1920], ['wa_status', 1080, 1920], ['landscape', 1920, 1080], ['a4_portrait', 2480, 3508],
    ]);
  });

  it('renders every template in every format at the requested size, reflecting template, format, text and colour changes', () => {
    const base = defaultSettings(null, { ...EMPTY_CONTENT, headline: 'Combo Pagi', price: 'RM6.50', businessName: 'Kedai Boss' });
    POSTER_TEMPLATES.forEach((template) => POSTER_FORMATS.forEach((format) => {
      const plan = planPoster({ ...base, templateId: template.templateId, formatId: format.id }, 1, measure);
      expect([plan.width, plan.height]).toEqual([format.width, format.height]);
      expect(plan.overflow).toEqual([]);
    }));
    const t01 = planPoster({ ...base, templateId: 'T01' }, 0, measure);
    const t04 = planPoster({ ...base, templateId: 'T04' }, 0, measure);
    expect(t04.ops.some((op) => op.kind === 'polygon')).toBe(true);
    expect(t01.ops.some((op) => op.kind === 'polygon')).toBe(false);
    expect(texts({ ...base, content: { ...base.content, headline: 'Teh Tarik Pagi' } })).toContain('Teh Tarik Pagi');
    expect(planPoster({ ...base, colors: { ...base.colors, background: '#00283D' } }, 0, measure).background).toBe('#00283D');
    const t05 = planPoster({ ...base, templateId: 'T05' }, 4, measure);
    expect(t05.ops.filter((op) => op.kind === 'image')).toHaveLength(4);
  });

  it('wraps long and Chinese text deterministically and reports content that cannot fit', () => {
    expect(wrapText('买一送一限时优惠', 3 * 10, (text) => measure(text, 10, 700))).toEqual(['买一送', '一限时', '优惠']);
    expect(wrapText('Supercalifragilistic', 50, (text) => measure(text, 10, 700)).every((line) => measure(line, 10, 700) <= 50)).toBe(true);
    const settings = defaultSettings(null, { ...EMPTY_CONTENT, headline: 'Promosi Hujung Minggu', description: 'Penerangan '.repeat(27), conditions: Array.from({ length: 6 }, () => 'Syarat ini sangat panjang dan menerangkan setiap butiran pembelian yang layak untuk tawaran ini dengan terperinci') });
    const plan = planPoster({ ...settings, formatId: 'ig_square' }, 0, measure);
    expect(plan.overflow).toContain('description');
    expect(plan.overflow.length).toBeGreaterThan(0);
    const issues = validatePosterConfiguration(settings, { linked: false, offer: null, stale: false, overflow: plan.overflow });
    expect(issues).toContainEqual(expect.objectContaining({ code: 'TEXT_OVERFLOW', severity: 'error' }));
    // Conditions are never silently cut: every condition line is still present in the plan output.
    expect(texts({ ...settings, formatId: 'a4_portrait' })).toContain('Syarat ini');
  });

  it('checks contrast and preview scaling', () => {
    expect(contrastRatio('#131313', '#F7F2ED')).toBeGreaterThan(15);
    expect(readableInk('#00283D')).toBe('#F7F2ED');
    expect(readableInk('#EC6541')).toBe('#131313');
    expect(calculatePreviewScale(2480, 3508, 400, 600)).toBeCloseTo(400 / 2480);
    expect(calculatePreviewScale(1920, 1080, 1000, 300)).toBeCloseTo(300 / 1080);
    expect(calculatePreviewScale(1080, 1080, 2000, 2000)).toBe(1);
    const lowContrast = defaultSettings(null, { ...EMPTY_CONTENT, headline: 'X' });
    expect(validatePosterConfiguration({ ...lowContrast, colors: { ...lowContrast.colors, background: '#EC6541', text: '#F9815E' } }, { linked: false, offer: null, stale: false, overflow: [] })).toContainEqual(expect.objectContaining({ code: 'LOW_CONTRAST' }));
  });
});

describe('promotion-linked posters', () => {
  it('transfers genuine offer details and keeps internal finance off the poster', async () => {
    const { record } = await saveCombo();
    const content = contentFromPromotion(record, 'Kedai Boss', labels);
    expect(content).toMatchObject({ productNames: ['Nasi Lemak', 'Teh Ais'], price: 'RM6.50', originalPrice: 'RM7.50', savings: 'Jimat RM1.00', headline: 'Combo Pagi' });
    const settings = defaultSettings(null, content);
    const output = `${JSON.stringify(settings)} ${texts(settings)}`;
    ['RM3.30', 'RM3.20', '49.23', '3.30', '3.20', '330', '320', '4923'].forEach((secret) => expect(output).not.toContain(secret));
    expect(validatePosterConfiguration(settings, { linked: true, offer: deriveOffer(record, labels), stale: false, overflow: [] }).filter((issue) => issue.severity === 'error')).toEqual([]);
  });

  it('flags edited financial terms and stale calculations', async () => {
    const { record, nasi } = await saveCombo();
    const offer = deriveOffer(record, labels);
    const settings = defaultSettings(null, contentFromPromotion(record, 'Kedai Boss', labels));
    const edited = { ...settings, content: { ...settings.content, price: 'RM5.00' } };
    expect(validatePosterConfiguration(edited, { linked: true, offer, stale: false, overflow: [] })).toContainEqual(expect.objectContaining({ code: 'FINANCIAL_TERMS_EDITED' }));
    localProductsRepository.updateProduct(nasi.id, { costPriceSen: 300 });
    const stale = checkFreshness(record, localProductsRepository.readAll()).freshness !== 'current';
    expect(stale).toBe(true);
    expect(validatePosterConfiguration(settings, { linked: true, offer, stale, overflow: [] })).toContainEqual(expect.objectContaining({ code: 'STALE_FINANCIALS' }));
  });

  it('never labels manual prices as verified and flags risky claims for review', () => {
    const manual = defaultSettings(null, { ...EMPTY_CONTENT, headline: 'Stok terhad! Dijamin laris', price: 'RM5.00', originalPrice: 'RM9.00' });
    const codes = validatePosterConfiguration(manual, { linked: false, offer: null, stale: false, overflow: [] }).map((issue) => issue.code);
    expect(codes).toEqual(expect.arrayContaining(['UNVERIFIED_PRICE', 'UNVERIFIED_ORIGINAL_PRICE', 'CLAIM_REVIEW']));
  });
});

describe('photo upload and storage', () => {
  it('accepts real PNG bytes, rejects spoofed or oversized files and handles missing assets', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => fakeBitmap(800, 600)));
    const prepared = await prepareImage(new Blob([pngBytes()], { type: 'image/png' }));
    expect(prepared).toMatchObject({ type: 'image/png', image: { width: 800, height: 600 } });
    await expect(prepareImage(new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/png' }))).rejects.toMatchObject({ code: 'IMAGE_UNSUPPORTED' });
    await expect(prepareImage(new Blob([new Uint8Array(MAX_IMAGE_BYTES + 1)], { type: 'image/jpeg' }))).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' });
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('decode'); }));
    await expect(prepareImage(new Blob([pngBytes()]))).rejects.toMatchObject({ code: 'IMAGE_DECODE_FAILED' });
    vi.stubGlobal('createImageBitmap', vi.fn(async () => fakeBitmap(13_000, 100)));
    await expect(prepareImage(new Blob([pngBytes()]))).rejects.toBeInstanceOf(PosterAssetError);
  });

  it('falls back to session-only storage when IndexedDB is unavailable and reports missing photos', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => fakeBitmap(400, 300)));
    const prepared = await prepareImage(new Blob([pngBytes()]));
    const stored = await posterAssetsRepository.saveAsset(prepared);
    expect(stored.persisted).toBe(false);
    await expect(posterAssetsRepository.loadImage(stored.id)).resolves.toMatchObject({ width: 400 });
    await expect(posterAssetsRepository.loadImage(crypto.randomUUID())).rejects.toMatchObject({ code: 'ASSET_NOT_FOUND' });
    await posterAssetsRepository.cleanupUnreferenced(new Set([stored.id]));
    await expect(posterAssetsRepository.loadImage(stored.id)).resolves.toBeTruthy();
    await posterAssetsRepository.cleanupUnreferenced(new Set());
    await expect(posterAssetsRepository.loadImage(stored.id)).rejects.toMatchObject({ code: 'ASSET_NOT_FOUND' });
  });

  it('replaces and removes photos in poster settings and persists them with the saved promotion', async () => {
    const { record } = await saveCombo();
    const settings = defaultSettings(null, contentFromPromotion(record, 'Kedai Boss', labels));
    const first = { assetId: crypto.randomUUID(), fit: 'fill' as const, focusX: 0.5, focusY: 0.5 };
    const replacement = { ...first, assetId: crypto.randomUUID(), fit: 'fit' as const };
    const withPhoto = savedPromotionsRepository.updateSavedPromotion(record.id, { posterSettings: { ...settings, photos: [first] } });
    expect(withPhoto.posterSettings!.photos).toEqual([first]);
    const replaced = savedPromotionsRepository.updateSavedPromotion(record.id, { posterSettings: { ...settings, photos: [replacement] } });
    expect(replaced.posterSettings!.photos[0]!.assetId).toBe(replacement.assetId);
    expect(savedPromotionsRepository.updateSavedPromotion(record.id, { posterSettings: { ...settings, photos: [] } }).posterSettings!.photos).toEqual([]);
    expect(posterPreferences.write({ templateId: 'T04', formatId: 'ig_story', exportType: 'jpeg' })).toBe(true);
    expect(posterPreferences.read()).toMatchObject({ templateId: 'T04', formatId: 'ig_story', exportType: 'jpeg' });
  });
});

describe('PNG and JPG export', () => {
  const ready = () => defaultSettings(null, { ...EMPTY_CONTENT, headline: 'Combo Pagi', price: 'RM6.50' });

  it('renders PNG and JPG at the exact requested dimensions', async () => {
    const calls = mockCanvas();
    const png = await exportPosterBlob({ ...ready(), formatId: 'a4_portrait' }, [], 'png');
    const jpg = await exportPosterBlob({ ...ready(), formatId: 'landscape' }, [], 'jpeg', 0.92);
    expect(png.size).toBeGreaterThan(0);
    expect(jpg.size).toBeGreaterThan(0);
    expect(calls).toEqual([{ type: 'image/png', quality: 0.92, width: 2480, height: 3508 }, { type: 'image/jpeg', quality: 0.92, width: 1920, height: 1080 }]);
  });

  it('refuses invalid configurations, missing images and failed canvas output', async () => {
    mockCanvas();
    await expect(exportPosterBlob({ ...ready(), content: { ...EMPTY_CONTENT } }, [], 'png')).rejects.toMatchObject({ code: 'INVALID_CONFIGURATION' });
    await expect(exportPosterBlob({ ...ready(), photos: [{ assetId: crypto.randomUUID(), fit: 'fill', focusX: 0.5, focusY: 0.5 }] }, [null], 'png')).rejects.toMatchObject({ code: 'MISSING_IMAGE' });
    vi.restoreAllMocks();
    mockCanvas({ blob: null });
    await expect(exportPosterBlob(ready(), [], 'png')).rejects.toMatchObject({ code: 'BLOB_FAILED' });
    vi.restoreAllMocks();
    mockCanvas({ context: false });
    await expect(exportPosterBlob(ready(), [], 'jpeg')).rejects.toBeInstanceOf(PosterExportError);
  });

  it('builds safe filenames and revokes object URLs after download starts', () => {
    vi.useFakeTimers();
    expect(posterFilename('Combo Pagi — Nasi Lemak!', { ...ready(), formatId: 'ig_portrait' }, 'png')).toBe('jual-lah-promo-combo-pagi-nasi-lemak-1080x1350.png');
    expect(posterFilename('../../etc/passwd', ready(), 'jpeg')).toMatch(/^jual-lah-promo-etc-passwd-1080x1350\.jpg$/);
    expect(posterFilename('买一送一', ready(), 'png')).toBe('jual-lah-promo-poster-1080x1350.png');
    const create = vi.fn(() => 'blob:poster');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob(new Blob(['x']), 'file.png');
    expect(click).toHaveBeenCalledOnce();
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:poster');
    vi.useRealTimers();
  });
});

describe('Poster Maker page', () => {
  it('loads a saved promotion, keeps the private summary outside the preview and makes no network request', async () => {
    mockCanvas();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { record } = await saveCombo();
    notifySavedPromotionsChanged();
    render(<MemoryRouter initialEntries={[`/app/poster?promotionId=${record.id}`]}><Routes><Route path="/app/poster" element={<PosterMakerPage />} /></Routes></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Pembuat Poster.' })).toBeInTheDocument();
    expect(screen.getByText('Cipta poster promo bisnes boss dalam beberapa langkah.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('poster-preview')).toBeInTheDocument());
    expect(screen.getByLabelText(i18n.t('poster.fields.price', { ns: 'common' }))).toHaveValue('RM6.50');
    expect(screen.getByText(i18n.t('poster.verified', { ns: 'common' }))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('poster.privateSummary', { ns: 'common' }))).toBeInTheDocument();
    expect(screen.getByTestId('poster-preview').closest('[aria-label]')?.textContent ?? '').not.toContain('RM 3.20');
    const download = screen.getByRole('button', { name: i18n.t('poster.download', { ns: 'common' }) });
    expect(download).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: i18n.t('poster.reviewConfirm', { ns: 'common' }) }));
    expect(download).toBeEnabled();
    fireEvent.change(screen.getByLabelText(i18n.t('poster.fields.price', { ns: 'common' })), { target: { value: 'RM5.00' } });
    expect(screen.getByText(i18n.t('poster.revalidate', { ns: 'common' }))).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects an unknown promotionId and falls back to a manual poster', async () => {
    mockCanvas();
    render(<MemoryRouter initialEntries={['/app/poster?promotionId=not-a-uuid']}><Routes><Route path="/app/poster" element={<PosterMakerPage />} /></Routes></MemoryRouter>);
    expect(screen.getByText(i18n.t('poster.invalidPromotion', { ns: 'common' }))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('poster.manualNotice', { ns: 'common' }))).toBeInTheDocument();
  });
});
