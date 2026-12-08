import { formatById, templateById, type PosterContent, type PosterPalette, type PosterSettings, type PosterTemplate } from './poster.schema';

export const POSTER_FONT_FAMILY = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const DARK = '#131313';
const LIGHT = '#F7F2ED';

export interface PosterImage { source: CanvasImageSource; width: number; height: number }
export type Measure = (text: string, sizePx: number, weight: number) => number;

type TextOp = { kind: 'text'; field: keyof PosterContent; lines: string[]; x: number; y: number; width: number; size: number; weight: number; lineHeight: number; color: string; align: 'left' | 'center'; strike?: boolean };
type ShapeOp =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number; color: string; alpha?: number }
  | { kind: 'circle'; x: number; y: number; r: number; color: string; alpha?: number; stroke?: number }
  | { kind: 'polygon'; points: Array<[number, number]>; color: string; alpha?: number }
  | { kind: 'image'; slot: number; x: number; y: number; w: number; h: number; r: number };
export type DrawOp = TextOp | ShapeOp;

export interface PosterPlan { width: number; height: number; background: string; ops: DrawOp[]; overflow: Array<keyof PosterContent> }

/* ── colour ─────────────────────────────────────────────────────────── */

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

/** Picks the brand ink with the stronger contrast on a surface. */
export function readableInk(surface: string): string {
  return contrastRatio(surface, DARK) >= contrastRatio(surface, LIGHT) ? DARK : LIGHT;
}

/* ── text fitting ───────────────────────────────────────────────────── */

const CJK_RANGES: Array<[number, number]> = [[0x3000, 0x303f], [0x3400, 0x9fff], [0xf900, 0xfaff], [0xff00, 0xffef]];
const isCjk = (char: string) => { const code = char.codePointAt(0) ?? 0; return CJK_RANGES.some(([low, high]) => code >= low && code <= high); };

function tokens(text: string): string[] {
  const result: string[] = [];
  let word = '';
  for (const char of text) {
    if (isCjk(char)) { if (word) result.push(word); word = ''; result.push(char); }
    else if (char === ' ') { if (word) result.push(word); word = ''; result.push(' '); }
    else word += char;
  }
  if (word) result.push(word);
  return result;
}

export function wrapText(text: string, maxWidth: number, measure: (value: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  const push = () => { if (line.trim()) lines.push(line.trim()); line = ''; };
  for (const token of tokens(text.replace(/\s+/g, ' ').trim())) {
    const candidate = line + token;
    if (measure(candidate.trim()) <= maxWidth || !line.trim()) {
      if (measure(candidate.trim()) <= maxWidth) { line = candidate; continue; }
      // A single token wider than the box is broken by character.
      for (const char of token) {
        if (measure((line + char).trim()) > maxWidth && line.trim()) push();
        line += char;
      }
      continue;
    }
    push();
    line = token === ' ' ? '' : token;
  }
  push();
  return lines;
}

export interface FitResult { lines: string[]; size: number; fits: boolean }

/** Shrinks from `size` to `minSize` until the text wraps within `maxLines`; never truncates. */
export function fitText(text: string, options: { maxWidth: number; maxLines: number; size: number; minSize: number; weight: number }, measure: Measure): FitResult {
  const step = Math.max(1, Math.round(options.size / 40));
  for (let size = options.size; size >= options.minSize; size -= step) {
    const lines = wrapText(text, options.maxWidth, (value) => measure(value, size, options.weight));
    if (lines.length <= options.maxLines && lines.every((line) => measure(line, size, options.weight) <= options.maxWidth)) return { lines, size, fits: true };
  }
  const lines = wrapText(text, options.maxWidth, (value) => measure(value, options.minSize, options.weight));
  return { lines, size: options.minSize, fits: false };
}

/* ── layout ─────────────────────────────────────────────────────────── */

function decorations(template: PosterTemplate, palette: PosterPalette, W: number, H: number, u: number): ShapeOp[] {
  const a = palette.accent;
  switch (template.decorativeVariant) {
    case 'circles': return [0, 1, 2].map((i) => ({ kind: 'circle', x: W - 60 * u, y: 80 * u, r: (110 + i * 70) * u, color: a, alpha: 0.22, stroke: 14 * u }));
    case 'bigPrice': return [{ kind: 'circle', x: W * 0.92, y: H * 0.12, r: 220 * u, color: a, alpha: 0.18 }, { kind: 'circle', x: W * 0.05, y: H * 0.95, r: 160 * u, color: a, alpha: 0.12 }];
    case 'gift': {
      const x = W - 230 * u; const y = 60 * u; const s = 160 * u;
      return [
        { kind: 'rect', x, y: y + 40 * u, w: s, h: s * 0.8, r: 12 * u, color: a, alpha: 0.9 },
        { kind: 'rect', x: x - 10 * u, y: y + 20 * u, w: s + 20 * u, h: 40 * u, r: 10 * u, color: a },
        { kind: 'rect', x: x + s / 2 - 12 * u, y: y + 20 * u, w: 24 * u, h: s * 0.8 + 20 * u, r: 4 * u, color: palette.pricePanel },
        { kind: 'circle', x: x + s / 2 - 26 * u, y: y + 6 * u, r: 22 * u, color: palette.pricePanel },
        { kind: 'circle', x: x + s / 2 + 26 * u, y: y + 6 * u, r: 22 * u, color: palette.pricePanel },
      ];
    }
    case 'lightning': {
      const x = W - 260 * u; const y = 40 * u;
      return [{ kind: 'polygon', color: a, alpha: 0.95, points: [[x + 120 * u, y], [x + 20 * u, y + 170 * u], [x + 100 * u, y + 170 * u], [x + 60 * u, y + 320 * u], [x + 220 * u, y + 120 * u], [x + 135 * u, y + 120 * u], [x + 190 * u, y]] }];
    }
    case 'grid': return Array.from({ length: 12 }, (_, i) => ({ kind: 'circle' as const, x: W - (40 + (i % 4) * 36) * u, y: (40 + Math.floor(i / 4) * 36) * u, r: 7 * u, color: a, alpha: 0.6 }));
    case 'stamps': return Array.from({ length: 5 }, (_, i) => ({ kind: 'circle' as const, x: W - (70 + i * 78) * u, y: 70 * u, r: 30 * u, color: palette.accent, alpha: 0.55, stroke: 6 * u }));
    case 'minimal': return [{ kind: 'rect', x: 72 * u, y: 48 * u, w: W - 144 * u, h: 3 * u, r: 0, color: a, alpha: 0.6 }, { kind: 'rect', x: 72 * u, y: H - 51 * u, w: W - 144 * u, h: 3 * u, r: 0, color: a, alpha: 0.6 }];
    case 'blocks': return [{ kind: 'rect', x: 0, y: H - 36 * u, w: W, h: 36 * u, r: 0, color: a }, { kind: 'rect', x: W - 180 * u, y: 0, w: 180 * u, h: 180 * u, r: 0, color: palette.accent, alpha: 0.85 }];
  }
}

/**
 * Pure layout: turns poster settings into draw operations at the export size.
 * Preview and export both draw this same plan (preview only scales the canvas).
 * Only customer-facing `content` fields are read; no financial internals exist here.
 */
export function planPoster(settings: PosterSettings, photoCount: number, measure: Measure): PosterPlan {
  const template = templateById(settings.templateId);
  const { width: W, height: H } = formatById(settings.formatId);
  const palette = settings.colors;
  const { content, typography } = settings;
  const u = Math.min(W, H) / 1080;
  const pad = 72 * u;
  const landscape = W > H * 1.2;
  const align = typography.align;
  const ops: DrawOp[] = [...decorations(template, palette, W, H, u)];
  const overflow: Array<keyof PosterContent> = [];
  const bigPrice = template.decorativeVariant === 'bigPrice';
  const priceInk = readableInk(palette.pricePanel);

  const columnW = landscape ? W * 0.55 - pad * 1.5 : W - pad * 2;
  const columnX = pad;
  let y = pad + (template.decorativeVariant === 'minimal' ? 24 * u : 0);

  const block = (field: keyof PosterContent, text: string, opts: { size: number; minSize: number; maxLines: number; weight: number; color: string; lineHeight: number; gap: number; x?: number; width?: number; align?: 'left' | 'center'; strike?: boolean }) => {
    if (!text.trim()) return;
    const width = opts.width ?? columnW;
    const x = opts.x ?? columnX;
    const fit = fitText(text, { maxWidth: width, maxLines: opts.maxLines, size: opts.size, minSize: opts.minSize, weight: opts.weight }, measure);
    if (!fit.fits) overflow.push(field);
    const textAlign = opts.align ?? align;
    ops.push({ kind: 'text', field, lines: fit.lines, x: textAlign === 'center' ? x + width / 2 : x, y, width, size: fit.size, weight: opts.weight, lineHeight: opts.lineHeight, color: opts.color, align: textAlign, strike: opts.strike });
    y += fit.lines.length * fit.size * opts.lineHeight + opts.gap;
  };
  /** Runs a layout step without keeping its output; returns the height it would use. */
  const dryRun = (step: () => void): number => {
    const saved = { y, ops: ops.length, overflow: overflow.length };
    step();
    const height = y - saved.y;
    y = saved.y; ops.length = saved.ops; overflow.length = saved.overflow;
    return height;
  };

  const headline = typography.uppercase ? content.headline.toLocaleUpperCase() : content.headline;
  block('businessName', content.businessName, { size: 34 * u, minSize: 24 * u, maxLines: 2, weight: 700, color: palette.text, lineHeight: 1.2, gap: 18 * u });
  block('headline', headline, { size: (bigPrice ? 84 : 112) * u * typography.headlineScale, minSize: 48 * u, maxLines: landscape ? 3 : 4, weight: typography.weight, color: palette.text, lineHeight: 1.08, gap: 22 * u });
  block('description', content.description, { size: 36 * u * typography.bodyScale, minSize: 24 * u, maxLines: 4, weight: 500, color: palette.text, lineHeight: 1.35, gap: 22 * u });
  block('productNames', content.productNames.filter(Boolean).join(' + '), { size: 38 * u * typography.bodyScale, minSize: 24 * u, maxLines: 3, weight: 700, color: palette.text, lineHeight: 1.25, gap: 24 * u });

  const conditions = content.conditions.filter((line) => line.trim());
  const footer = (): void => {
    conditions.forEach((line) => block('conditions', `• ${line}`, { size: 28 * u * typography.bodyScale, minSize: 20 * u, maxLines: 3, weight: 500, color: palette.text, lineHeight: 1.3, gap: 8 * u }));
    block('dates', content.dates, { size: 30 * u * typography.bodyScale, minSize: 22 * u, maxLines: 2, weight: 700, color: palette.text, lineHeight: 1.3, gap: 14 * u });
    if (content.cta.trim()) {
      const fit = fitText(content.cta, { maxWidth: columnW - 64 * u, maxLines: 2, size: 32 * u, minSize: 22 * u, weight: 800 }, measure);
      if (!fit.fits) overflow.push('cta');
      const pillW = Math.min(columnW, Math.max(...fit.lines.map((line) => measure(line, fit.size, 800))) + 64 * u);
      const pillH = fit.lines.length * fit.size * 1.2 + 32 * u;
      const pillX = align === 'center' ? columnX + (columnW - pillW) / 2 : columnX;
      ops.push({ kind: 'rect', x: pillX, y, w: pillW, h: pillH, r: pillH / 2, color: palette.accent });
      ops.push({ kind: 'text', field: 'cta', lines: fit.lines, x: pillX + pillW / 2, y: y + 16 * u, width: pillW - 64 * u, size: fit.size, weight: 800, lineHeight: 1.2, color: readableInk(palette.accent), align: 'center' });
      y += pillH + 14 * u;
    }
    block('contact', content.contact, { size: 26 * u, minSize: 20 * u, maxLines: 2, weight: 600, color: palette.text, lineHeight: 1.3, gap: 0 });
  };

  const hasPrice = Boolean(content.price.trim() || content.savings.trim() || content.originalPrice.trim());
  const pricePanel = (x: number, width: number) => (): void => {
    const inner = width - 64 * u;
    const panel: Extract<ShapeOp, { kind: 'rect' }> = { kind: 'rect', x, y, w: width, h: 0, r: 36 * u, color: palette.pricePanel };
    ops.push(panel);
    y += 28 * u;
    block('originalPrice', content.originalPrice, { size: 36 * u, minSize: 26 * u, maxLines: 1, weight: 600, color: priceInk, lineHeight: 1.2, gap: 4 * u, x: x + 32 * u, width: inner, align: 'center', strike: true });
    block('price', content.price, { size: (bigPrice ? 220 : 150) * u, minSize: 64 * u, maxLines: 1, weight: 800, color: priceInk, lineHeight: 1.05, gap: 8 * u, x: x + 32 * u, width: inner, align: 'center' });
    block('savings', content.savings, { size: 38 * u, minSize: 26 * u, maxLines: 2, weight: 800, color: priceInk, lineHeight: 1.2, gap: 0, x: x + 32 * u, width: inner, align: 'center' });
    y += 28 * u;
    panel.h = y - panel.y;
  };

  const slots = Math.min(template.photoSlotCount, photoCount);
  const footerHeight = dryRun(footer);
  if (landscape) {
    const rightX = W * 0.55;
    const rightW = W - rightX - pad;
    const price = pricePanel(rightX, rightW);
    const priceHeight = hasPrice ? dryRun(price) : 0;
    const photoH = slots ? H - pad * 2 - (hasPrice ? priceHeight + 28 * u : 0) : 0;
    const textBottom = y;
    if (slots && photoH > 120 * u) photoGrid(ops, slots, rightX, pad, rightW, photoH, u);
    if (hasPrice) {
      y = slots && photoH > 120 * u ? pad + photoH + 28 * u : (H - priceHeight) / 2;
      price();
      if (y > H - pad + 1) overflow.push('price');
    }
    y = Math.max(textBottom, H - pad - footerHeight);
    footer();
    if (y > H - pad + 1) overflow.push(conditions.length ? 'conditions' : 'description');
  } else {
    const price = pricePanel(columnX, columnW);
    const priceHeight = hasPrice ? dryRun(price) : 0;
    const remaining = H - pad - footerHeight - (hasPrice ? priceHeight + 24 * u : 0) - y;
    if (remaining < 0) overflow.push(conditions.length ? 'conditions' : 'description');
    else if (slots && remaining > 160 * u) {
      photoGrid(ops, slots, columnX, y, columnW, remaining - 24 * u, u);
      y += remaining;
    } else y += remaining / 2;
    if (hasPrice) { price(); y += 24 * u; }
    footer();
  }

  return { width: W, height: H, background: palette.background, ops, overflow: [...new Set(overflow)] };
}

function photoGrid(ops: DrawOp[], slots: number, x: number, y: number, w: number, h: number, u: number): void {
  const gap = 18 * u;
  if (slots <= 1) { ops.push({ kind: 'image', slot: 0, x, y, w, h, r: 32 * u }); return; }
  const cellW = (w - gap) / 2;
  const cellH = (h - gap) / 2;
  Array.from({ length: Math.min(slots, 4) }).forEach((_, slot) => ops.push({ kind: 'image', slot, x: x + (slot % 2) * (cellW + gap), y: y + Math.floor(slot / 2) * (cellH + gap), w: cellW, h: cellH, r: 24 * u }));
}

/* ── drawing ────────────────────────────────────────────────────────── */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function canvasMeasure(ctx: CanvasRenderingContext2D): Measure {
  return (text, size, weight) => { ctx.font = `${weight} ${size}px ${POSTER_FONT_FAMILY}`; return ctx.measureText(text).width; };
}

/** Draws a plan; `scale` maps export pixels to the target canvas (1 for export). */
export function drawPlan(ctx: CanvasRenderingContext2D, plan: PosterPlan, settings: PosterSettings, images: Array<PosterImage | null>, scale = 1): void {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = plan.background;
  ctx.fillRect(0, 0, plan.width, plan.height);
  for (const op of plan.ops) {
    ctx.save();
    ctx.globalAlpha = 'alpha' in op && op.alpha !== undefined ? op.alpha : 1;
    switch (op.kind) {
      case 'rect': ctx.fillStyle = op.color; roundRect(ctx, op.x, op.y, op.w, op.h, op.r); ctx.fill(); break;
      case 'circle':
        ctx.beginPath(); ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2);
        if (op.stroke) { ctx.strokeStyle = op.color; ctx.lineWidth = op.stroke; ctx.stroke(); } else { ctx.fillStyle = op.color; ctx.fill(); }
        break;
      case 'polygon':
        ctx.beginPath(); op.points.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath();
        ctx.fillStyle = op.color; ctx.fill(); break;
      case 'image': drawImage(ctx, op, settings, images[op.slot] ?? null); break;
      case 'text': {
        ctx.fillStyle = op.color;
        ctx.textAlign = op.align;
        ctx.textBaseline = 'top';
        ctx.font = `${op.weight} ${op.size}px ${POSTER_FONT_FAMILY}`;
        op.lines.forEach((line, index) => {
          const lineY = op.y + index * op.size * op.lineHeight;
          ctx.fillText(line, op.x, lineY);
          if (op.strike) {
            const width = ctx.measureText(line).width;
            const left = op.align === 'center' ? op.x - width / 2 : op.x;
            ctx.fillRect(left, lineY + op.size * 0.55, width, Math.max(2, op.size * 0.07));
          }
        });
        break;
      }
    }
    ctx.restore();
  }
}

function drawImage(ctx: CanvasRenderingContext2D, op: Extract<ShapeOp, { kind: 'image' }>, settings: PosterSettings, image: PosterImage | null): void {
  const photo = settings.photos[op.slot];
  roundRect(ctx, op.x, op.y, op.w, op.h, op.r);
  ctx.fillStyle = settings.colors.pricePanel;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (!image || !photo) return;
  ctx.clip();
  const ratio = photo.fit === 'fill' ? Math.max(op.w / image.width, op.h / image.height) : Math.min(op.w / image.width, op.h / image.height);
  const w = image.width * ratio;
  const h = image.height * ratio;
  ctx.drawImage(image.source, op.x + (op.w - w) * photo.focusX, op.y + (op.h - h) * photo.focusY, w, h);
}

/** Display scale that fits the export size inside the available preview box. */
export function calculatePreviewScale(width: number, height: number, maxWidth: number, maxHeight: number): number {
  if (maxWidth <= 0 || maxHeight <= 0) return 0;
  return Math.min(1, maxWidth / width, maxHeight / height);
}

export function posterDimensions(settings: PosterSettings): { width: number; height: number } {
  const { width, height } = formatById(settings.formatId);
  return { width, height };
}
