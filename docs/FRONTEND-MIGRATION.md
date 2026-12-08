# Frontend migration

## Architecture

The original application uses a React/Vite client, an Express API, MongoDB, Google authentication, and the shared TypeScript workspace. The frontend-first MVP uses static JSON, versioned browser storage, local financial and decision engines, and an optional disabled-by-default Vercel AI function.

## Migration 01

- `npm run dev` builds the shared package and starts the client only. `npm run dev:legacy` retains the old dual-server development command.
- Member entry uses a local workspace. First-time visitors see onboarding; returning visitors enter their requested member route. `/login` redirects to the local workspace and accepts only validated internal member destinations.
- The server JSON remains the authoritative promotion source. `client/public/data/promotions.json` is a byte-identical frontend copy. Update the server source first, then run `npm run sync:promotions`; `npm run check:promotions` is included in frontend development and build commands. Do not hand-edit both. The client validates the full dataset with Zod.
- The promotion library and detail pages use static JSON without Express. Product, builder, profit, comparison, and account-settings routes show a temporary migration state while their original source remains intact.
- Legacy auth, MongoDB, and financial engine source remains in place for migration reference.

## Local storage contract

`client/src/services/storage.service.ts` defines reserved keys for workspace, preferences, products, builder draft, saved promotions, and poster preferences. Records use `{ schemaVersion: 1, updatedAt, data }`. Invalid or unreadable records are not overwritten by workspace updates. If browser storage is unavailable or full, the workspace remains usable for the current session and displays a persistence warning. The workspace has a browser-generated UUID, default display name `Boss`, and pending/completed/skipped onboarding state. It is not a cloud identity or credential.

Only workspace persistence is active in Migration 01. The language switcher also retains its existing local preference key.

## Remaining work

- Migration 02: typed local product repository, business profile and settings, dashboard product metrics.
- Migration 03: move the financial engine, reconnect builder/profit/compare, remove remaining Express dependencies, then retire obsolete backend code safely.
- Step 10: review and cite knowledge sources. The promotion dataset's 60 examples are illustrative; zero verified references exist.
- A future Vercel `/api/recommend` function will keep the ILMU key server-side. It is not implemented yet.

## Existing merchant data

MongoDB may contain merchant records. No database records were accessed or modified during Migration 01. Before removing the backend, determine whether export/import is required for validated products, business profiles, and any existing drafts. LocalStorage is device/browser scoped; clearing site data may remove records.

## Verification

Shared and client type checks passed. Client lint passed with three existing React hook dependency warnings. After the code recheck, the client suite passed 128 tests across 11 files. The frontend production build passed and included `data/promotions.json`; `npm run check:promotions` verified 30 definitions and 60 illustrative examples against the canonical source. Browser verification remains unverified because browser access was denied in this session and the sandbox could not connect to the local Vite port. Legacy server tests were not run.

## Migration 02 — local merchant records

`client/src/features/products/repositories/local-products.repository.ts` is the single product repository. It stores validated product arrays in `jual-lah:products:v1` using the existing `{ schemaVersion, updatedAt, data }` envelope. Each product has a stable UUID and integer-sen prices. Missing storage means a new empty list; malformed, unsupported-version, duplicate-ID, or inaccessible records cause an error without replacing raw data. Product writes return errors when browser storage fails. The repository provides CRUD, archive/restore, query/filter/sort/pagination, summary, active product selection, and a financial snapshot for Migration 03. Products and the dashboard subscribe to local and same-browser-tab storage changes.

`/app/products` and `/app/settings` are restored. The dashboard displays actual local product totals and recent products; an empty workspace remains empty. Settings edits the existing workspace profile and language preference, with no Google identity fields or account API calls. Workspace language is the documented source of truth; the legacy locale key remains a fallback for older browsers.

Backup export uses `jual-lah-backup` schema version 1 with export timestamp, validated workspace, products, and preferred language. Import reads a local JSON file (2 MB limit), validates the full schema and duplicate IDs, previews business name/product count/date/version, and requires confirmation before replacing data. The importer saves a recovery copy under `jual-lah:backup-recovery:v1` before writing and attempts rollback if a write fails. Browser storage is not transactional; rollback can itself fail, and users should retain downloaded backups. No backup data is uploaded.

At the end of Migration 02, builder and profit routes still showed migration states and the server-side financial engine was untouched. Migration 03 work is documented below. Existing MongoDB merchant records have not been accessed or transferred; determine whether an export is needed before retiring the backend.

Migration 02 verification: shared and client TypeScript checks passed; client ESLint passed with no warnings; all 151 client tests passed across 14 files; `npm run build:client` passed; and `npm run check:promotions` confirmed 30 definitions and 60 illustrative examples. Vite reported a bundle size advisory for the main JavaScript chunk. Browser interaction was not verified because this migration used code and terminal checks only. Legacy server tests were not run.

## Migration 03 — local financial workflows

`shared/src/financial/` is the single calculation implementation, exported by `@jual-lah/shared/financial`. The preserved server financial modules are re-exports or thin adapters to that package. The client profit service validates requests, loads the static 30-definition dataset, resolves current local product snapshots, rejects missing or archived references, and calls the shared engine directly. No active builder, profit, product, knowledge, dashboard, or settings feature calls the old REST API. The legacy API client and server remain in source for data-retention and migration reference.

`shared/promotions.json` is canonical. `npm run sync:promotions` generates both `client/public/data/promotions.json` and the preserved `server/src/knowledge/promotions.json`; `npm run check:promotions` detects drift and checks 30 definitions plus 60 illustrative examples. Neither copy is edited independently.

The current campaign draft uses `jual-lah:builder-draft:v1` with the existing versioned envelope and a validated `CampaignDraft` value: schema version 1, campaign name, sales goal, description, period, combination mode, and stable promotion blocks with dataset version and typed field values. Changes save after 450 ms; proceeding to Profit Check flushes the draft. The builder reports saved, unsaved, failed, or invalid storage states. Corrupted raw data is preserved until a merchant explicitly starts a new draft. Drafts are not a saved-promotion history.

Profit Check and comparison use current product prices each time they calculate. Repeated product references in multiple blocks do not create extra purchased quantities; gift and reward fields are excluded from purchased contents. Independent and alternative modes request a selected offer. Combined offers use the shared transaction ledger. P30 package tiers have an editor and scenario tier selector. Conditional, deferred, incompatible, and missing-input statuses remain visible rather than being treated as successful calculations. Campaign simulation uses a merchant-entered transaction count and fixed expenditure; it is not a demand forecast.

Backup schema version 1 remains compatible with Migration 02 files. New backups optionally include the current draft. Import reports missing draft product references, preserves recoverable draft data, requires explicit confirmation, and keeps a recovery copy of previous workspace, products, and draft. LocalStorage writes are not atomic; users should retain downloaded backups.

`npm run dev` starts the frontend only; `npm run build` builds shared plus frontend. `npm run dev:legacy` and `npm run build:legacy` preserve the old server path. Existing MongoDB records were not accessed, exported, or deleted. A merchant-data transfer decision is required before permanent backend retirement. Step 10 research remains provisional; Step 12B adds a serverless boundary but public AI stays disabled pending provider and abuse-guard verification. No AI key is exposed to the browser. Full offline reload is not guaranteed because no PWA cache was added.

Migration 03 verification used source inspection and terminal tests only. Browser interaction and responsive rendering remain NOT VERIFIED.

Automated verification on Migration 03: `npm run typecheck -w shared`, `npm run typecheck -w client`, and `npm run lint -w client` passed without warnings. `npm test -w client` passed 164 tests across 16 files. The preserved pure financial suite `npm test -w server -- --run tests/financial-engine.test.ts` passed 46 tests without Express or MongoDB. `npm run check:promotions` passed with 30 definitions and 60 illustrative examples. `npm run build` succeeded for shared and frontend; Vite reported a main JavaScript chunk size advisory. A production-JavaScript scan found no ILMU key names, MongoDB URI marker, JWT secret names, Google client secret marker, or Node file-system/path imports. No browser verification or deployment was performed.

## Step 10 static knowledge addition

`shared/data/` is canonical for the new research datasets. `npm run knowledge:sync` copies them into `client/public/data/`; `npm run knowledge:check` detects drift. The frontend knowledge service validates every static JSON load with shared Zod schemas. `/app/references` is active and clearly separates zero verified business references from twelve illustrative examples. No backend API is used. Research source collection is incomplete; no candidate rule is executed or scored. The legacy backend and merchant-data retention precautions remain unchanged.

## Step 11 intelligence layer

The active recommendation route loads actual local products and static knowledge through the existing services. Shared TypeScript evaluates typed three-state rules, bounded candidate configurations and hard financial constraints, then assembles a serializable context. No recommendation is persisted as an authoritative result; product changes invalidate the page’s current result and transfer reruns the financial evaluation. Local ideas never need Express, MongoDB, or AI. Step 12B adds an optional serverless AI request after explicit disclosure and click. Step 10 research remains provisional.

## Step 13 — saved promotions and posters

Saved promotions use the reserved key `jual-lah:saved-promotions:v1` through the existing `readVersioned`/`writeVersioned` envelope. Poster preferences and the manual poster draft use `jual-lah:poster-preferences:v1`. Poster photos are IndexedDB blobs (`jual-lah-poster-assets` → `assets`), and LocalStorage keeps only their IDs. The builder origin (rule-based or AI source and accepted copy) is session-scoped (`jual-lah:builder-origin:v1`). Backups gained optional `savedPromotions` and `posterPreferences` sections while staying at schema version 1. Older backups import unchanged and leave existing saved promotions in place. Photo files are not part of JSON backups. No Express, MongoDB, cloud storage or AI request is involved. The reserved-route placeholder page was removed now that both routes are implemented. Verification: automated tests only; real image export and runtime viewport checks are pending.

## Step 15 — final QA

Verification by terminal only: shared/client typecheck and lint passed, 244/244 client tests passed (25 files), `npm run build:client` passed. The main chunk is now 857.56 kB (gzip 272.17 kB), down from 899.84 kB. No secrets were found in `client/dist`. Storage keys and backup schema are unchanged. Browser, viewport and real image export remain NOT VERIFIED. Details: `FINAL-QA-REPORT.md`.
