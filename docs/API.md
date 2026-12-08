# Jual Lah! — API

Base URL (development): `http://localhost:5000/api` (proxied by Vite at `/api`).

## Response convention

Every endpoint returns the envelope from `@jual-lah/shared`:

```json
{ "success": true, "message": "OK", "data": { } }
```

Errors use `{ "success": false, "message": "…" }` with the appropriate HTTP status.

## Implemented endpoints (Step 01)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api` | API name, version, environment and endpoint map. |
| GET | `/api/health` | Liveness. `data.database` mirrors the real Mongoose state: `connected` / `connecting` / `disconnected` / `unconfigured`. |
| GET | `/api/ready` | Dependency readiness. Returns 503 with per-dependency `detail` when Google / ILMU / database configuration is missing. |

## Authentication endpoints (Step 04)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/auth/status` | — | Configuration availability (`authAvailable`, cache: no-store). |
| POST | `/api/auth/challenge` | origin | Single-use login challenge; sets `jl_challenge` cookie, returns nonce. |
| POST | `/api/auth/google` | origin + challenge | Verifies Google ID token server-side; creates/reuses account; issues access token + httpOnly refresh cookie (`jl_refresh`, path `/api/auth`). |
| POST | `/api/auth/refresh` | origin + cookie | Rotates the refresh session (reuse detection revokes the family); returns new access token. |
| POST | `/api/auth/logout` | origin + cookie | Revokes the current session; clears cookies. |
| POST | `/api/auth/logout-all` | Bearer | Revokes all sessions of the authenticated user. |
| GET | `/api/auth/me` | Bearer | Sanitized profile of the authenticated user. |
| PATCH | `/api/users/me` | Bearer + origin | Allowlisted profile fields (displayName, businessName, businessType). |
| PATCH | `/api/users/me/preferences` | Bearer + origin | preferredLanguage (ms/en/zh). |
| POST | `/api/users/me/onboarding` | Bearer + origin | Complete (`status: completed` + optional businessName/businessType from the validated category list) or skip (`status: skipped`) first-time setup. Persists onboarding status. |

Error envelope carries a machine-readable `code` (e.g. `AUTH_UNCONFIGURED`,
`INVALID_GOOGLE_CREDENTIAL`, `SESSION_EXPIRED`, `ACCOUNT_DISABLED`,
`UNTRUSTED_ORIGIN`, `VALIDATION_ERROR`). All auth responses use `Cache-Control: no-store`.

## Product endpoints (Step 06)

All product routes require a Bearer access token; every query is scoped to the
authenticated user's internal ID (userId is never accepted from clients;
other users' products return 404 without disclosing existence).

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/products` | List with `search`, `category`, `status` (active/archived/all), `sort` (newest/oldest/name_asc/name_desc/price_low/price_high/profit_high), `page`, `limit` (max 100). Regex search is escaped. Returns `{ items, pagination }`. |
| GET | `/api/products/summary` | Real counts: `totalActive`, `totalArchived`, `totalSaved`, `categoriesUsed`. |
| POST | `/api/products` | Create (strict Zod: name ≤100, validated category/unit, integer sen ≥ 0). |
| GET | `/api/products/:id` | One product (owner-scoped). |
| PATCH | `/api/products/:id` | Allowlisted fields only (mass-assignment rejected). |
| DELETE | `/api/products/:id` | Hard delete (owner-scoped, honest result). |

Money is stored as integer sen. Profit/margin are computed by the shared util
on both sides: `profit = price − cost`, `margin = profit/price × 100`
(null margin at zero price; loss-making products are allowed with a frontend warning).

## Knowledge endpoints (Step 07)

Read-only, Bearer-authenticated, served from the validated static dataset
(`server/src/knowledge/promotions.json`, version 2026.12.1 — 30 promotions,
60 illustrative examples; `npm run validate:knowledge` validates it):

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/knowledge/promotions` | All enabled promotion definitions + dataset meta. |
| GET | `/api/knowledge/promotions/meta` | Dataset version, promotion count, category + goal ids. |
| GET | `/api/knowledge/promotions/:id` | One promotion by stable ID (P01…P30); 404 otherwise. |

`/meta` is declared before `/:id` so the static path never matches the dynamic
route. There are no write endpoints — merchants can never modify global definitions.

## Promotion Builder (Step 08)

No new backend endpoints: the builder consumes the existing
`/api/knowledge/promotions*` (definitions) and `/api/products*` (real
owner-scoped products) endpoints. Campaign drafts live in client state only —
persistence arrives with Step 13, and the authoritative financial validation
endpoint belongs to Step 09.

## Financial endpoints (Step 09)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/profit/evaluate` | One transaction evaluation: result (revenue, cost breakdown, contribution, margin bps, savings, break-even, target price), volume compensation, block outcomes, evaluation trace. |
| POST | `/api/profit/compare` | Up to 4 scenarios with descriptive indicators; differing contents flagged. |
| POST | `/api/profit/simulate` | Campaign totals from merchant-entered transaction counts (labeled Andaian, never forecasts). |
| POST | `/api/profit/simulate-simple` | Standalone simulator: products + proposed price → same result shape. |

All: Bearer + origin validation, strict Zod bodies (bounded blocks/products/
quantities/money), owner-scoped product reload from MongoDB, `no-store`.

## Reserved (501 Not Implemented)

`/api/promotions`, `/api/recommendations`, `/api/profit`,
`/api/campaigns` — return 501 until each module ships; no fake success responses.

## Roadmap endpoints

- **Step 04 (auth):** Google ID token verification → JWT access + refresh cookies
  (httpOnly, `SameSite=None; Secure` cross-origin between Vercel and Render),
  refresh-session records in MongoDB, logout, account isolation by Google `sub`.
- **Steps 06–09:** products, promotions, profit simulation, saved promotions — all
  merchant-owned records scoped to the authenticated user ID.
- **Step 12:** recommendations — POST merchant context, receive validated promotion
  recommendations; financial figures always recomputed server-side.

## Rate limiting

Global: 300 requests / 15 min (`draft-7` headers). Auth endpoints will use a
stricter limiter via `createRateLimiter`.
