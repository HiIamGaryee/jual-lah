# Jual Lah! — local-first MVP

Run `npm run dev` for the frontend only, or `npm run build` for the shared package and frontend production bundle. No MongoDB, Google, JWT, or Express connection is required for the active non-AI application. The legacy dual-server command remains `npm run dev:legacy` for migration reference.

Step 12A generates a local Full Prompt and validates the AI response contract. The collapsed Prompt Preview on `/app/recommendations` can copy or download the request without contacting an AI provider. See [AI prompt engine](docs/AI-PROMPT-ENGINE.md).

Step 13 adds local Saved Promotions (`/app/saved`) and a Poster Maker (`/app/poster`) with eight templates, six export sizes and on-device PNG/JPG export. Posters never show internal costs or margins, and photos stay in the browser (IndexedDB). See [Saved promotions](docs/SAVED-PROMOTIONS.md) and [Poster Maker](docs/POSTER-MAKER.md).

Step 15 final QA (source review and terminal only) fixed URL-scheme validation, reduced-motion support, select/link consistency and clipboard errors; 244 client tests pass. Browser verification is still pending and the pitch deck (Step 14) is not implemented. See [Final QA report](docs/FINAL-QA-REPORT.md).

Step 12B adds an optional Vercel `/api/recommend` function and AI result panel. Public AI is disabled by default until provider compatibility, credentials, budget, and enforceable platform abuse controls are verified. Local recommendations work without it. See [ILMU integration](docs/ILMU-AI-INTEGRATION.md).

The local workspace supports product CRUD, dashboard summaries, settings, a 30-type promotion library, a draft builder, deterministic profit evaluation, simulation, and comparison. Browser storage holds merchant products and drafts; static promotion knowledge comes from `shared/promotions.json`, generated into `client/public/data/promotions.json`. JSON backup includes the current draft when present. Clearing site data can remove merchant records.

See [docs/FRONTEND-MIGRATION.md](docs/FRONTEND-MIGRATION.md) for the active architecture, storage contracts, test evidence, and data-retention limits. The original full-stack notes below are retained as historical reference; `server/` remains inactive by default until any MongoDB merchant-data transfer decision is complete.

# Jual Lah!

**Buat Promo. Kira Untung. Terus Jual.**

A promotion planning and profit simulation platform for Malaysian small traders —
pasar malam vendors, home businesses and small retail shops. Create promotional
offers, calculate profits, receive consumer-psychology-driven recommendations,
and generate promotional materials.

## Original technology stack (historical)

**Frontend** (`client/`): React 18, Vite 6, TypeScript (strict), Tailwind CSS v4,
shadcn/ui-style primitives, Motion, Lucide React, React Router, Zustand, React
Hook Form, Zod, Recharts, i18next / react-i18next, Sonner, Vitest.
Google Identity Services integration arrives in Step 04.

**Backend** (`server/`): Node.js 20+, Express, TypeScript (strict), MongoDB via
Mongoose, Zod, dotenv, CORS, Helmet, Express Rate Limit, Cookie Parser, JWT,
Google Auth Library, Open SDK-ready layout for the future ILMU AI integration,
Vitest + Supertest.

**Shared** (`shared/`): common types and constants consumed by both apps
(integer-sen money model, API envelopes, brand constants).

## Current prerequisites

- Node.js ≥ 20
- npm ≥ 10
- No database or Google credentials for local-first development

## Installation

```bash
npm install       # installs all npm workspaces from the repo root
```

## Legacy environment variables (not required by the local frontend)

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

Fill in what you have; development can run in an explicitly unconfigured state
(no MongoDB / Google / ILMU credentials) and the UI will say so honestly.
Production startup **fails** when required configuration is missing. Never
commit real `.env` files.

| Variable (server) | Purpose |
|---|---|
| `PORT` | Backend port (default 5000) |
| `CLIENT_ORIGINS` | CORS allowlist (comma-separated) |
| `MONGODB_URI` | MongoDB connection string |
| `GOOGLE_CLIENT_ID` | Google OAuth audience (Step 04) |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Token signing secrets (Step 04) |
| `ILMU_API_KEY` / `ILMU_BASE_URL` / `ILMU_MODEL` | ILMU AI provider (Steps 10–12) |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Application token issuer/audience (defaults: jual-lah) |
| `AUTH_COOKIE_SECURE` | Force cookie Secure flag (`auto` = on unless development) |
| `LOGIN_CHALLENGE_TTL_SECONDS` | Login challenge lifetime (default 300) |

## Development commands

```bash
npm run dev          # frontend only, with static promotion dataset check
npm run dev:client   # frontend only
npm run dev:legacy   # optional legacy frontend + Express
```

The active app does not proxy its financial, product, or knowledge calls to Express.

## Legacy MongoDB configuration (inactive in the local MVP)

1. Start a local MongoDB or create a free Atlas cluster.
2. Put the connection string in `server/.env` as `MONGODB_URI`.
3. Restart `npm run dev:server` — logs will show `[database] connected`.
   Without a URI the server runs with `database: "unconfigured"` health status.

## Health checks

```bash
curl http://localhost:5000/api/health   # liveness + real database state
curl http://localhost:5000/api/ready    # dependency readiness (503 when unconfigured)
```

## Build commands

```bash
npm run build           # shared → client
npm run build:client    # frontend production build (client/dist)
npm run build:legacy    # shared → client → server
npm run build:server    # backend TypeScript compile (server/dist)
npm start -w server     # run compiled backend (uses environment PORT)
```

## Testing & quality

```bash
npm run test        # Vitest: server (supertest API tests) + client (jsdom tests)
npm run typecheck   # strict TypeScript across all workspaces
npm run lint        # ESLint across all workspaces
```

## Development roadmap

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the full 16-step plan. Steps 01–03
are complete; Step 04 (Google authentication) is implemented with automated
tests — live Google login requires configuration:
[`docs/GOOGLE-AUTH-SETUP.md`](docs/GOOGLE-AUTH-SETUP.md) and
[`docs/DATABASE-SETUP.md`](docs/DATABASE-SETUP.md). Other documents:
[`docs/PROJECT.md`](docs/PROJECT.md), [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md),
[`docs/API.md`](docs/API.md), [`docs/KNOWLEDGE-BASE.md`](docs/KNOWLEDGE-BASE.md),
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Step 10 knowledge foundation

Research datasets live in `shared/data/`; `npm run knowledge:sync` publishes validated static assets and `npm run knowledge:check` detects drift. The ten selected books are metadata-only profiles. There are currently no reviewed sources or verified business campaigns. `/app/references` labels original examples as illustrative. See `docs/RESEARCH-METHODOLOGY.md` and `docs/KNOWLEDGE-BASE.md`.

## Rule-based promotion ideas

Open `/app/recommendations` after adding local products. Choose a sales goal and products, optionally set a target margin or budget, then calculate local rule-based suggestions. Results use the shared financial engine, show suitability scores and exclusions, and can be transferred into a protected builder draft. The scores are heuristics, not sales forecasts; research sources and business cases remain unverified. See `docs/INTELLIGENCE-ENGINE.md`.
