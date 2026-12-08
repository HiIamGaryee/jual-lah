# Jual Lah! — Step 15 Final QA Report

Date: 2026-12-08. Method: source review and terminal commands only. No browser, device, Computer Use or deployment was used.

## Evidence levels

| Level | Meaning |
|---|---|
| Verified | A terminal command ran and passed in this session |
| Automated-test verified | Covered by a passing Vitest test (jsdom, mocked Canvas/IndexedDB where noted) |
| Source-reviewed | Code was read; behaviour was not executed |
| Not verified | Not checked |
| Blocked | Needs credentials, a deployed environment or a real browser |

## Command results

| Command | Result |
|---|---|
| `npm run build -w shared` | Passed |
| `npm run typecheck -w shared` / `-w client` (3 tsconfigs) | Passed |
| `npm run lint -w shared` / `-w client` | Passed, 0 warnings |
| `npx vitest run` (client) | 244 passed / 244, 25 files |
| `npm run build:client` | Passed. 30 promotion definitions, 60 illustrative examples. Knowledge check: 10 book profiles, 40 pending concepts, 0 verified business references, 8 candidate rules |
| Secret scan of `client/dist/**/*.js` | No ILMU key/base URL names, `sk-`/`AIza` tokens, MongoDB URIs or `JWT_SECRET` |
| `npm audit --omit=dev` | 7 advisories (4 moderate, 3 high). See Security |

## Feature inventory

| Feature | Route | Status |
|---|---|---|
| Landing page | `/` | Implemented, not fully tested (static checks only) |
| About / pitch deck | `/about` | Not implemented (placeholder; Step 14 not done) |
| Local workspace and onboarding | `/app/onboarding` | Implemented and tested |
| Products CRUD | `/app/products` | Implemented and tested |
| Promotion library (30 types) | `/app/promotions` | Implemented and tested |
| Builder and draft | `/app/builder` | Implemented and tested |
| Profit check, simulator, compare | `/app/profit*` | Implemented and tested |
| Rule-based recommendations | `/app/recommendations` | Implemented and tested |
| Prompt preview (copy/download) | `/app/recommendations` | Implemented and tested |
| AI recommendations (`/api/recommend`) | serverless | Blocked by configuration (disabled by default; mocked tests only) |
| Knowledge references | `/app/references` | Implemented and tested; research partially implemented (0 reviewed sources) |
| Saved promotions | `/app/saved` | Implemented and tested |
| Poster Maker and export | `/app/poster` | Implemented, not fully tested (mocked Canvas; real image output not verified) |
| JSON backup and import | `/app/settings` | Implemented and tested (poster photos excluded) |
| Google login / MongoDB server | legacy | Inactive by design (migration reference) |

## Findings and fixes

| # | Issue | Root cause | Fix | Verification | Remaining limitation |
|---|---|---|---|---|---|
| 1 | Knowledge `originalUrl` accepted `javascript:` URLs | `z.string().url()` accepts any URL scheme | `httpUrl` schema (http/https only) in `shared/src/knowledge` | `final-qa.test.ts` | Rendering still relies on this validation |
| 2 | Onboarding save error showed a raw key | `auth.errors.generic` did not exist in any locale | Uses `onboarding.saveError` (ms/en/zh) | i18n key test | None |
| 3 | JS animations ignored reduced motion | motion had no `MotionConfig` | `MotionConfig reducedMotion="user"` + `LazyMotion` with `m` | Typecheck, test suite | Not checked in a real browser |
| 4 | Main chunk 899.84 kB (gzip 284 kB) | Full motion bundle | `LazyMotion(domAnimation)` | Build: 857.56 kB (gzip 272.17 kB) | Vite >500 kB advisory remains; Compare chunk (recharts) is 399 kB |
| 5 | Native `<select>` in ProfitCheck, Compare and References | Inconsistent controls | `SelectField` / Radix Select | Tests updated to drive Radix | Not checked on touch devices |
| 6 | Internal `<a href>` caused full page reloads | Plain anchors | React Router `Link` | Tests (router-wrapped) | None |
| 7 | Simulator showed RM0.00 for unknown amounts | `amount ?? 0` | Shows `—` | Source-reviewed | None |
| 8 | Clipboard copy failed silently (AI panel); prompt preview treated a copy failure as stale | Missing error handling | Toast success/failure, `ai.copyFailed` | Source-reviewed, i18n test | None |
| 9 | Full test suite timed out at random under parallel load | 5 s default timeout | `testTimeout: 15_000` | 244/244 | Suite takes about 3 minutes |
| 10 | Unused `MigrationPendingPage` | Dead code | Deleted | Typecheck, lint | None |

## Financial fixture

The bundle of Nasi Lemak (cost 250, price 500) and Teh Ais (80/250) at 650 sen gives revenue 650, cost 330, contribution 320, margin 4923 bps (≈49.23%) and savings 100 sen. This is asserted in `local-financial.test.ts`. The poster `deriveOffer` and saved snapshot paths are covered in `poster.test.tsx` and `saved-promotions.test.tsx`.

## Datasets

30 promotions (P01–P30, unique), 60 illustrative examples, 40 psychology concepts (unique IDs, all pending review), 10 metadata-only books, 12 local examples, 31 promotion–psychology mappings, 8 candidate decision rules, 0 sources and 0 verified business references.

## Security

- The source has no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `localStorage.clear()` in app code.
- AI handler (source-reviewed and mocked tests):
  - POST only, with content-type and size checks.
  - Gated by `AI_ENABLED` and `AI_PUBLIC_GUARD_READY`.
  - HTTPS endpoint, timeout via abort, Zod-validated output.
- `AI_DAILY_REQUEST_LIMIT` is documented but **not enforced**, as stated in `docs/ILMU-AI-INTEGRATION.md`.
- Uploads: the file type is checked by its magic bytes. Files over 5 MB or 12000 px are rejected, and images are resized to at most 2400 px.
- npm audit: advisories in `react-router(-dom)`, `i18next`, `zod` (via the legacy server's `openai`), `gaxios` and `uuid` (legacy server). There were no blind upgrades. The suggested `zod@4` fix is a breaking change. Review the `react-router-dom` and `i18next` patch upgrades separately.

## Not verified / blocked

- Real browser rendering on iPhone 17 and MacBook M1 viewports, keyboard and screen-reader passes, and real PNG/JPG output.
- Live AI provider, deployment and offline reload.
- WCAG conformance is not claimed. The app is not claimed to be production ready.
- LocalStorage is per-browser and not atomic. Clearing site data removes merchant data. Poster photos are not in JSON backups.
