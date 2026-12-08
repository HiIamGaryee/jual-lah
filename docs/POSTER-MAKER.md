# Poster Maker (Step 13)

Route: `/app/poster`, with optional parameters:
- `?promotionId=<uuid>`: must be a non-archived saved promotion; anything else shows a notice and falls back to a manual poster.
- `?source=builder`: the current validated builder configuration for this session, handed over from Profit Check.

No backend, no AI request, and no external image service. Everything is rendered on the device with native Canvas 2D. No new dependencies were added.

## Sources

| Source | Offer figures | Label |
|---|---|---|
| Saved promotion | Derived from the calculated snapshot: price = revenue, original price only if the normal value is genuinely higher, savings only if > 0 | "Offer figures match the last successful calculation" while unedited and fresh |
| Current builder check | Same derivation from the just-calculated result | Settings can't be saved until the promotion is saved |
| Accepted recommendation | Goes through Builder → Profit Check; accepted AI copy travels with it | Copy is marked "Reviewed AI-assisted copy" only when the source was AI |
| Manual | Typed by the merchant | "Manually entered content… not financially validated" |

Editing a price, original price or savings on a linked poster flags it as needing revalidation and links back to review the offer. Stale product costs (see [SAVED-PROMOTIONS.md](SAVED-PROMOTIONS.md)) show the same warning.

## Financial privacy

The renderer reads only `settings.content`, which holds customer-facing text. Costs, total variable cost, contribution, margins, scores, warnings, constraints, prompts and psychology IDs are never placed in poster content. The editor shows a separate **private financial summary** card outside the preview, and it is never drawn. Tests confirm that RM3.30, RM3.20 and 49.23% don't appear in the plan or settings for the regression fixture.

## Templates

The canonical metadata is in `shared/data/poster-templates.json`: versioned, Zod-validated at load, and contains no executable code or HTML. A typed renderer maps each `decorativeVariant` to original geometric shapes. No logos or third-party artwork are used.

| ID | Name | Background | Decoration | Photo slots | Typical promotions |
|---|---|---|---|---|---|
| T01 | Bold Combo | Orange | Concentric circles | 1 | Bundles, combos |
| T02 | Big Price | Navy | Oversized price | 0 | Quantity, fixed price |
| T03 | Gift Edition | Light cream | Gift box, coral accent | 1 | Free gift, samples |
| T04 | Flash Sale | Black | Orange lightning | 1 | Genuine time-limited offers |
| T05 | Mix & Match | Cream | 2×2 photo grid | 4 | Mix & Match, build your own |
| T06 | Loyalty Club | Coral | Stamp circles | 0 | Loyalty, referral |
| T07 | Minimal Premium | Light cream | Thin editorial rules | 1 | Upgrades, tiered packages |
| T08 | Custom Merchant | Navy/orange/cream | Colour blocks | 1 | Any promotion |

For a linked promotion, the Poster Maker picks the first template that supports the promotion's first type.

## Formats

| Format | Pixels |
|---|---:|
| Instagram Square | 1080 × 1080 |
| Instagram Portrait | 1080 × 1350 |
| Instagram Story | 1080 × 1920 |
| WhatsApp Status | 1080 × 1920 |
| Landscape | 1920 × 1080 |
| A4 Portrait | 2480 × 3508 |

A4 corresponds to roughly 300 DPI. **No DPI metadata is embedded** in the exported files.

## Renderer architecture

`client/src/features/posters/`
- `poster.schema.ts`: formats, palettes, template dataset, and the settings and preferences schemas
- `poster-renderer.ts`
  - `planPoster(settings, photoCount, measure)`: pure layout at the **export size**; returns draw ops plus `overflow` fields
  - `drawPlan(ctx, plan, settings, images, scale)`: draws the ops
  - Also: `fitText`, `wrapText`, `contrastRatio`, `readableInk`, `calculatePreviewScale`
- `poster.service.ts`
  - Content derivation, `validatePosterConfiguration`, export (`exportPosterBlob`, `exportPosterAsPng`, `exportPosterAsJpeg`), `posterFilename`, `downloadBlob`
  - Preferences, plus helpers for the builder source and asset references
- `poster-assets.repository.ts`: photo validation, resizing and IndexedDB storage
- `PosterMakerPage.tsx`: the editor and scaled preview

Preview and export share one plan. The preview only scales the canvas, using `calculatePreviewScale` times the device pixel ratio (capped at 2). CSS width is `exportWidth × scale` inside a `max-w-full` box. The page never puts a 1080 px canvas into the layout.

### Text fitting

- Each field has a bounded box, a maximum line count, and start and minimum font sizes.
- Text wraps by word, by character for CJK, and by character for a word longer than the box. Font size shrinks step by step down to the minimum.
- If text still doesn't fit, the field is reported in `overflow`. Export is then blocked with "Text does not fit: …".
- Conditions and prices are never truncated.

### Typography

Plus Jakarta Sans comes from the bundled `@fontsource-variable` package, so export makes no external font request. CJK falls back to system fonts: PingFang SC, Hiragino Sans GB, Noto Sans SC or Microsoft YaHei. The controls are headline size, body size, alignment, weight (700/800) and an uppercase headline.

### Colours

Presets: Template colours, Jual Lah Original, Midnight, Soft Cream, Bold Orange, and Merchant Custom (colour pickers with validated hex input).
- Price panel and call-to-action text automatically use whichever brand ink (black or cream) has the higher contrast.
- If text-to-background contrast is below 4.5:1, a warning is shown.
- Poster colours never change the site theme.

## Product photos

- Accepted formats are JPEG, PNG and WebP, checked by **magic bytes**, not by file name or MIME type. SVG and anything else is rejected.
- Maximum file size is 5 MB.
- The photo must decode with `createImageBitmap`. Sources larger than 12,000 px per side are rejected. Larger photos are downscaled to a longest side of 2400 px before storage (PNG stays PNG; others are re-encoded as JPEG at 0.9).
- **Fit** (contain) or **Fill** (cover with horizontal/vertical focus) keeps the aspect ratio; photos are never stretched.
- Photos can be added, replaced and removed.

### Local image storage

- Photos are stored as IndexedDB blobs: database `jual-lah-poster-assets`, store `assets`, keyed by a stable UUID. LocalStorage holds only `{ assetId, fit, focusX, focusY }`.
- If IndexedDB is unavailable, photos are kept in memory for the session, and the merchant is warned that they will disappear.
- A missing asset shows "Photo missing" and blocks export until the photo is removed or re-added.
- Unreferenced assets are cleaned up after deleting a saved promotion or saving poster settings. Photos referenced by any saved poster, the manual draft or the open editor are kept.

## Export

1. Validate the poster (headline, overflow).
2. Confirm every photo has decoded.
3. Wait for local fonts to load.
4. Create a canvas at the exact format size and render the plan.
5. Call `toBlob`. A null or empty blob is an error.
6. Download through an object URL, revoked after one second.

- PNG uses the canvas default.
- JPG uses quality 0.92 by default (adjustable from 60–100%). The background is always painted opaque, so JPG never gets black transparent areas.
- File names follow `jual-lah-promo-<sanitized-name>-<w>x<h>.png|jpg`. Names that become empty after sanitizing (for example, Chinese-only names) fall back to `poster`.

Error codes, each with recovery text in BM, EN and ZH: `INVALID_CONFIGURATION`, `MISSING_IMAGE`, `FONT_UNAVAILABLE`, `CANVAS_UNAVAILABLE`, `CANVAS_RENDER_FAILED`, `BLOB_FAILED` (for example, memory limits) and `DOWNLOAD_UNSUPPORTED`. A failed export keeps the editor state.

The success message says "download started". The app cannot confirm that the operating system saved the file.

## Review and ethical checks

The merchant must tick a review checkbox before every export; any edit clears it.

Heuristic warnings cover:
- Manual prices and original prices
- Edited financial terms and stale calculations
- Phrases suggesting stock scarcity, guarantees, countdowns, testimonials or percentage discounts

These checks **cannot catch every misleading claim**.

## Preferences

LocalStorage `jual-lah:poster-preferences:v1` stores the last template, format, palette, export type and alignment, plus an optional manual poster draft (text and photo references only). Linked poster settings are saved inside the saved promotion's `posterSettings`.

## AI marketing copy

Accepted Step 12B copy (title, short description, customer copy, call to action, offer conditions) is carried through the builder origin and saved in the promotion's `marketingCopy`. The content editor offers one-tap "Use …" buttons. Making a poster never triggers an AI request, and there is no AI image generation.

## Verification status

- **Automated**: 16 poster tests, using a mocked Canvas 2D context and `createImageBitmap`.
- **Not verified**: real PNG/JPG pixel output, actual font rasterization, IndexedDB persistence across reloads, and runtime layout at the listed viewport widths. No browser was used in Step 13.
