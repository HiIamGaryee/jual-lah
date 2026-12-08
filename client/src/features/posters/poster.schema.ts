import { z } from 'zod';
import templatesJson from '../../../../shared/data/poster-templates.json';

export const POSTER_FORMATS = [
  { id: 'ig_square', labelKey: 'igSquare', width: 1080, height: 1080 },
  { id: 'ig_portrait', labelKey: 'igPortrait', width: 1080, height: 1350 },
  { id: 'ig_story', labelKey: 'igStory', width: 1080, height: 1920 },
  { id: 'wa_status', labelKey: 'waStatus', width: 1080, height: 1920 },
  { id: 'landscape', labelKey: 'landscape', width: 1920, height: 1080 },
  { id: 'a4_portrait', labelKey: 'a4Portrait', width: 2480, height: 3508 },
] as const;
export type PosterFormatId = (typeof POSTER_FORMATS)[number]['id'];
export type PosterFormat = (typeof POSTER_FORMATS)[number];
const FORMAT_IDS = POSTER_FORMATS.map((format) => format.id) as [PosterFormatId, ...PosterFormatId[]];

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
export const paletteSchema = z.object({ background: hex, text: hex, accent: hex, pricePanel: hex }).strict();
export type PosterPalette = z.infer<typeof paletteSchema>;

export const POSTER_PALETTES = [
  { id: 'original', labelKey: 'original', colors: { background: '#EC6541', text: '#131313', accent: '#00283D', pricePanel: '#F7F2ED' } },
  { id: 'midnight', labelKey: 'midnight', colors: { background: '#00283D', text: '#F7F2ED', accent: '#F9815E', pricePanel: '#131313' } },
  { id: 'soft_cream', labelKey: 'softCream', colors: { background: '#F7F2ED', text: '#131313', accent: '#E4D8CF', pricePanel: '#131313' } },
  { id: 'bold_orange', labelKey: 'boldOrange', colors: { background: '#EC6541', text: '#131313', accent: '#F9815E', pricePanel: '#131313' } },
] as const satisfies ReadonlyArray<{ id: string; labelKey: string; colors: PosterPalette }>;
export type PosterPaletteId = (typeof POSTER_PALETTES)[number]['id'] | 'template' | 'custom';

const localized = z.object({ ms: z.string().min(1), en: z.string().min(1), zh: z.string().min(1) }).strict();
export const DECORATIVE_VARIANTS = ['circles', 'bigPrice', 'gift', 'lightning', 'grid', 'stamps', 'minimal', 'blocks'] as const;
const templateSchema = z.object({
  templateId: z.string().regex(/^T\d{2}$/), localizedName: localized, localizedDescription: localized,
  supportedPromotionIds: z.array(z.string().regex(/^P\d{2}$/)).min(1), defaultPalette: paletteSchema,
  supportedFormats: z.array(z.enum(FORMAT_IDS)).min(1), supportedTextFields: z.array(z.string()).min(1),
  photoSlotCount: z.number().int().min(0).max(4), decorativeVariant: z.enum(DECORATIVE_VARIANTS),
  previewVariant: z.string().min(1), enabled: z.boolean(),
}).strict();
export const posterTemplateDatasetSchema = z.object({ schemaVersion: z.literal(1), datasetVersion: z.string().min(1), templates: z.array(templateSchema).min(1) }).strict();
export type PosterTemplate = z.infer<typeof templateSchema>;

/** Canonical template metadata (shared/data/poster-templates.json), validated at load. */
export const POSTER_TEMPLATE_DATASET = posterTemplateDatasetSchema.parse(templatesJson);
export const POSTER_TEMPLATES = POSTER_TEMPLATE_DATASET.templates.filter((template) => template.enabled);

const line = z.string().max(200);
export const posterContentSchema = z.object({
  businessName: z.string().max(80), headline: z.string().max(120), description: z.string().max(300),
  productNames: z.array(z.string().max(100)).max(8), price: z.string().max(30), originalPrice: z.string().max(30),
  savings: z.string().max(40), dates: z.string().max(80), conditions: z.array(line).max(6),
  cta: z.string().max(80), contact: z.string().max(100),
}).strict();
export type PosterContent = z.infer<typeof posterContentSchema>;

export const posterPhotoSchema = z.object({
  assetId: z.string().uuid(), fit: z.enum(['fit', 'fill']),
  focusX: z.number().min(0).max(1), focusY: z.number().min(0).max(1),
}).strict();
export type PosterPhoto = z.infer<typeof posterPhotoSchema>;

export const posterSettingsSchema = z.object({
  schemaVersion: z.literal(1), templateId: z.string().regex(/^T\d{2}$/), formatId: z.enum(FORMAT_IDS),
  paletteId: z.enum(['template', 'original', 'midnight', 'soft_cream', 'bold_orange', 'custom']), colors: paletteSchema,
  content: posterContentSchema,
  typography: z.object({ headlineScale: z.number().min(0.7).max(1.3), bodyScale: z.number().min(0.8).max(1.3), align: z.enum(['left', 'center']), weight: z.union([z.literal(700), z.literal(800)]), uppercase: z.boolean() }).strict(),
  photos: z.array(posterPhotoSchema).max(4),
  updatedAt: z.string().datetime(),
}).strict();
export type PosterSettings = z.infer<typeof posterSettingsSchema>;

export const posterPreferencesSchema = z.object({
  templateId: z.string().regex(/^T\d{2}$/), formatId: z.enum(FORMAT_IDS),
  paletteId: posterSettingsSchema.shape.paletteId, exportType: z.enum(['png', 'jpeg']), align: z.enum(['left', 'center']),
  manualDraft: posterSettingsSchema.nullable(),
}).strict();
export type PosterPreferences = z.infer<typeof posterPreferencesSchema>;

export function formatById(id: PosterFormatId): PosterFormat {
  return POSTER_FORMATS.find((format) => format.id === id) ?? POSTER_FORMATS[0];
}

export function templateById(id: string): PosterTemplate {
  return POSTER_TEMPLATES.find((template) => template.templateId === id) ?? POSTER_TEMPLATES[0]!;
}
