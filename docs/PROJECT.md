# Jual Lah! — Project

## Current architecture (Migration 03)

The active application is a React/Vite frontend with static promotion JSON, versioned browser storage for workspace/products/current builder draft, and a pure TypeScript financial engine in `shared/src/financial/`. Product snapshots are loaded at calculation time, so edited costs and prices affect new results. The dashboard, settings, product CRUD, promotion library, builder, simulator, profit check, and comparison do not require Express or MongoDB. `npm run dev` and `npm run build` start/build only the shared package and frontend. An optional disabled-by-default Vercel endpoint handles AI requests; no AI key belongs in a `VITE_` variable.

The rest of this document describes the original full-stack implementation and remains as migration reference. Existing MongoDB records were not examined or transferred. Do not retire the preserved server or database infrastructure until data retention is decided.

**Buat Promo. Kira Untung. Terus Jual.**

Jual Lah! is a promotion planning and profit simulation platform for Malaysian small
traders — pasar malam vendors, home businesses and small retail shops. Merchants create
promotional offers, calculate profits, receive intelligent recommendations grounded in
consumer psychology, and generate promotional materials.

## Architecture

| Package | Path | Role |
|---|---|---|
| `@jual-lah/client` | `client/` | React + Vite + TypeScript SPA (Tailwind CSS v4, shadcn/ui-style primitives, Motion, React Router, Zustand, i18next). |
| `@jual-lah/server` | `server/` | Express + TypeScript REST API (Mongoose, Zod-validated env, JWT-ready, modular service layout). |
| `@jual-lah/shared` | `shared/` | Shared types and constants (built to `dist/`, consumed by both apps). |

Monetary values are stored and computed as **integer sen** (1 RM = 100 sen); conversion
to RM happens only at display time (`formatMoney` in `client/src/utils/money.ts`).

## Key documents

- `ROADMAP.md` — the 16-step implementation plan.
- `DESIGN-SYSTEM.md` — approved brand palette, tokens and component rules.
- `API.md` — REST API surface and response conventions.
- `KNOWLEDGE-BASE.md` — future ILMU Intelligence Engine pipeline and rules.
- `DEPLOYMENT.md` — Vercel + Render + MongoDB Atlas deployment approach.

## Constraints carried across all steps

- No fake authentication, AI responses, or fabricated business data.
- Secrets stay on the backend; only `VITE_`-prefixed public config reaches the client.
- All merchant-owned records must be scoped to the authenticated user (implemented in Step 04).
- Development may run explicitly unconfigured (no MongoDB / Google / ILMU credentials);
  production startup fails loudly when required configuration is missing.

## Authentication (Step 04)

Google-only authentication: GIS JavaScript flow → server-side ID token
verification (Google Auth Library) → MongoDB `users` (unique `googleId`,
never merged by email) → HS256 access tokens (15 min, memory-only on the
client) → rotating httpOnly refresh sessions (`Path=/api/auth`, reuse
detection revokes the family). Single-use login challenges are bound to the
browser and consumed atomically. Protected `/app` routes redirect to
`/login?redirect=…` with validated internal-only destinations.

**Status**: implementation + automated tests complete (22 auth integration
tests against in-memory MongoDB with a mocked Google verifier). Live Google
login and Atlas verification are pending real credentials.

## Member workspace (Step 05)

Authenticated homepage at `/app`: welcome header (real name + optional
business name), orange hero CTA to the builder (honest pending state until
Step 08), summary cards with real local counts (products, non-archived saved
promotions; unreadable storage shows an error, never a fake zero), four sales-objective
quick actions that navigate to `/app/recommendations?goal=<validated id>`,
promotion-ideas preview carousel (shared dataset with the public landing),
product/saved previews from real local records, and a dismissible help card
(persisted locally, non-sensitive).

`/app/onboarding`: single-page, skippable business setup (name + 10 validated
categories shared between client and server). First login redirects here
preserving the intended destination; `onboardingStatus` (`completed`/`skipped`)
persists on the account so returning users are never re-prompted.

Desktop sidebar: 248px → 76px collapsible with tooltips, account panel at the
bottom; tablet uses a compact icon rail. `/app/settings` edits allowlisted
profile fields and syncs account language with i18next.

## Products module (Step 06)

`/app/products`: full CRUD with archive/restore, debounced search (300ms),
category chips (stable ids, i18n labels), all 7 sort options wired to real
query params, pagination, empty/loading/error states (loading and DB errors
are never displayed as a zero count), and dialogs: Add/Edit (shared form with
a live navy profit-preview panel recalculating client-side as prices change),
Detail (localized dates/currency, no raw IDs) and a two-step destructive
delete confirmation. The dashboard now shows the real active product count
and up to four recent products; the saved-promotion count is real since Step 13.

Model: `products` collection — owner `userId`, stable category/unit ids,
`costPriceSen`/`sellingPriceSen` (integer sen), optional informational
`stockQuantity` (explicitly not inventory management), `status`
active/archived, indexes `{userId, createdAt}`, `{userId, status}`,
`{userId, category, status}`. Ownership is enforced in the service layer:
every read/write matches `userId` from the auth context; cross-user access
returns 404.

## Financial engine (Step 09)

Deterministic TypeScript engine (`server/src/engines/financial/`) — the single
authoritative calculator for all 30 promotion types (15 reusable financial
model evaluators). Integer sen + basis points, documented rounding policy
(half-up discounts, ceiling minimum prices, safe-integer guards). Transaction
ledger prevents double counting in combined mode; eligibility engine handles
time windows (overnight-safe, Asia/Kuala_Lumpur), customer groups and
thresholds. Result statuses: calculated / conditional / requires_input /
incompatible / unsupported / invalid; contribution and margin classified
separately; unavailable metrics are null, never zero. Full evaluation trace
per result. Volume compensation ("67 sets to match 50 at normal price") is a
mathematical requirement, never a forecast.

API: POST `/api/profit/evaluate|compare|simulate|simulate-simple` —
Bearer-authenticated, strict Zod, products reloaded owner-scoped from
MongoDB (client costs never trusted), no-store caching.

UI: `/app/profit-check` (Step 08 draft consumed via an in-session store;
honest no-draft recovery), `/app/profit` (standalone simulator over the same
engine), `/app/compare` (up to 4 scenarios, Recharts cost-vs-contribution
chart, descriptive indicators only). Detailed docs: `docs/FINANCIAL-ENGINE.md`.

## Promotion Builder (Step 08)

`/app/builder` — the dynamic campaign builder. One campaign holds up to 10
independent promotion **blocks** (unique local `blockId`s so the same promotion
type can appear twice, e.g. two Add-on Deals for different products).

- **Campaign info**: name (≤100, required), sales objective (validated
  registry ids), optional notes/period (end ≥ start; the period describes the
  offer, never auto-activates it).
- **Dynamic forms**: generated from the canonical dataset's
  `configurationFields` via a typed `DynamicFieldRenderer` (12 discriminated
  field types). The dataset declares WHAT to render; the app owns rendering
  and validation — no code/HTML from JSON. Product fields render the
  merchant's real MongoDB products (active only, owner-scoped, duplicate
  entries prevented within quantity lists).
- **Field dependencies**: a typed registry (e.g. discount type → percentage vs
  fixed-amount child, same-product rule → hides the free-product selector).
  Hidden values are CLEARED — never silently submitted.
- **Block ops**: add (via searchable 30-promotion selector), duplicate,
  move up/down, remove; `?type=P01` from the library pre-adds the first block.
- **Combination modes**: Independent / Combined / Customer-picks-one. Combined
  mode escalates completeness to needs_review and emits a requiresReview info
  warning; not-stackable promotions warn. NO stacking math or profit claims.
- **Conflict detection** (configuration-level only): empty selections, zero
  quantities, conflicting fixed prices on one product, duplicate discounts,
  block dates outside the campaign period — each warning names its blocks.
- **Validation & completeness**: Zod draft schema + per-block field
  validation; statuses Belum Lengkap / Lengkap / Perlu Semakan; navy summary
  shows real counts (blocks, products involved, incomplete, compatibility).
  The Semak Untung CTA is blocked while incomplete, and shows an honest
  Step-09-pending state (no fake profit check).
- **Draft state**: React state only — no MongoDB campaign collection, no
  LocalStorage; saved campaigns are Step 13. The Step 09 transfer contract is
  a versioned payload (schemaVersion 1) carrying campaign info, ordered
  blocks with canonical ids + field values, and product **references only**
  (no prices — Step 09 reloads authoritative data from the backend).

## Promotion knowledge library (Step 07)

Canonical dataset: `server/src/knowledge/promotions.json` (versioned root:
schemaVersion/datasetVersion/promotions) — 30 promotions (P01–P30 with stable
slugs), 60 illustrative examples (2 each, labelled, integer sen), per-promotion
guides (what/when/how/cautions in 3 languages), provisional psychology
candidates (evidenceStatus `provisional` — reviewed in Step 10), 10 promotion
categories, 6 sales-goal mappings, 10 business suitability types, 15 financial
models, 12 configuration-field types (metadata for the Step 08 dynamic
builder), compatibility/stacking metadata, 15 risk flags, and manual vs
future-tracking operational capability (tracking promos honestly state that
the app does not auto-track redemption).

Registries and types live in `shared/src/constants/promotion-registry.ts`
(single source of truth for both apps). Zod validation:
`server/src/schemas/promotion-knowledge.schema.ts` + `npm run validate:knowledge`.
API: read-only `/api/knowledge/promotions*` (auth required). UI: `/app/promotions`
library (search in 3 languages + aliases, goal/category/business filters, featured
banner via deterministic business matching) and `/app/promotions/:slug` details
(guide, examples, cautions, expandable psychology, related ideas via deterministic
scoring, `Guna Promo Ini` → `/app/builder?type=Pxx` template-selection contract
with an honest Step-08-pending note). The public landing carousel now uses an
8-entry public projection generated from the dataset (no protected endpoints
for unauthenticated visitors); the dashboard carousel shows 6 canonical entries.

## Landing page (Step 03)

The public landing page at `/` replaces the Step 01 setup screen and consists of
14 sections in `client/src/features/landing/` (hero, brand marquee, problems,
feature bento grid, how-it-works, interactive demo, promotion carousel, AI
intelligence, merchant categories, about entrance, FAQ, final CTA, footer).

- **Interactive demo** (`utils/demo-calculator.ts`): pure TypeScript, integer
  sen, unit-tested. Formulas: contribution = promo price − total entered
  variable cost; margin = contribution / promo price; break-even = total cost;
  target price = ceil(cost / (1 − target margin)). The authoritative engine
  arrives in Step 09.
- **Navigation anchors**: `/#features`, `/#how-it-works`, `/#promotion-ideas`,
  `/#demo`; About Us → `/about`; CTAs → `/login` until auth (Step 04).
- **Truthful copy**: AI architecture labelled as planned (Steps 10–12); hero
  and demo figures labelled as examples; no fabricated reviews or stats.

## Frontend-first migration status

Migration 01 provides a local workspace and static promotion JSON. Migration 02 provides validated local product CRUD, live dashboard summaries, local profile/settings, and browser-side JSON backup import/export. Migration 03 moves the canonical financial engine into shared TypeScript, restores the builder and profit pages, and adds current-draft backup support. See `docs/FRONTEND-MIGRATION.md` for storage contracts and limitations. Existing Express/MongoDB source remains available until any merchant-data transfer decision is complete.

## Step 10 knowledge status

`shared/data/` contains candidate knowledge and a source registry; `shared/src/knowledge/` validates it. The frontend loads generated JSON through `client/src/features/knowledge/services/knowledge.service.ts`. Ten book profiles have metadata only; 40 psychology concepts and 31 mappings are pending; 12 local examples are illustrative; zero sources and business references are verified. The `/app/references` route does not invent cases. Step 11 recommendations and Step 12A local prompt assembly are implemented; Step 12B has a mocked serverless boundary but no live provider verification.

## Step 11 local recommendations

`/app/recommendations` uses the local product repository, validated static knowledge, and `@jual-lah/shared/intelligence` to produce bounded deterministic candidates. Current executable generation covers P01, P02, P05, P06, P07 and validated P01+P07 combinations. Other canonical types are shown as requiring input or conditional rather than presented as calculated. Hard financial constraints apply before heuristic suitability scoring; provisional psychology gets no verified-evidence points. Candidate transfer rechecks current product data and protects existing drafts. The optional AI action calls `/api/recommend` only after an explicit click; local recommendations never require it. See `docs/INTELLIGENCE-ENGINE.md` and `docs/ILMU-AI-INTEGRATION.md`.

## Saved promotions and Poster Maker (Step 13)

`/app/saved` lists locally saved promotions (draft, ready, archived) with search, status/type filters, sorting and actions: view, edit, duplicate, recalculate, create poster, archive/restore and delete. Each record keeps a dated, historical financial snapshot. Product cost or price changes mark it outdated, and deleted or archived products mark it for review. `/app/poster` renders eight original templates in six export sizes with native Canvas, using the same layout plan for preview and PNG/JPG export. Optional merchant photos are stored in IndexedDB. Internal costs, contribution and margins never reach the poster. See [SAVED-PROMOTIONS.md](SAVED-PROMOTIONS.md) and [POSTER-MAKER.md](POSTER-MAKER.md).

## Final QA (Step 15)

See `docs/FINAL-QA-REPORT.md` for the feature inventory, findings, and evidence levels. Knowledge URLs must be http(s). Motion respects `prefers-reduced-motion` via `MotionConfig`. Browser and device verification remain pending.
