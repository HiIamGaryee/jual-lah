# Jual Lah! — Deployment Approach

## Current local-first target

The active production target is a static React/Vite build on Vercel. From the repository root, `npm run build` validates the promotion dataset and builds `shared/` plus `client/`; publish `client/dist`. `client/vercel.json` supplies the SPA fallback and static-asset cache header. The static promotion asset is generated from `shared/promotions.json`; products, workspace, and the current builder draft remain in browser LocalStorage. Express, Render, MongoDB, JWT, Google credentials, and session cookies are not required by the active non-AI frontend. This is a deployment plan; no deployment was performed.

Step 12B adds one Vercel serverless `/api/recommend` function under `client/api/`. Set the Vercel project root to `client/`; `client/vercel.json` checks functions and static files before the SPA fallback. The ILMU key remains server-side and must never use a `VITE_` environment variable. Public AI remains disabled until provider compatibility and enforceable platform abuse controls are verified. See `docs/ILMU-AI-INTEGRATION.md`. Browser calculations and CRUD do not imply that the complete site reloads offline; no service worker or PWA cache has been implemented.

The Vercel/Render/Atlas design below is historical. Keep legacy infrastructure recoverable until any existing MongoDB merchant records are exported or confirmed unnecessary.

## Historical full-stack plan

Nothing is deployed in Step 01; this document records the intended approach.

## Hosting targets

| Service | Role | Notes |
|---|---|---|
| Vercel | Static frontend and optional `/api/recommend` function | Set project root to `client/`; build the shared workspace and client. Filesystem routes precede the SPA fallback. |
| Render / MongoDB | Retained legacy infrastructure only | No active frontend route requires them; do not retire before merchant-data decision. |
| Source hosting | Workspace source | Install npm workspaces from repository root where supported. |

## Build commands (from repository root)

```bash
npm install          # installs all workspaces
npm run build        # shared → client; no server build
```

## Environment configuration

- Frontend: no private credentials.
- Optional serverless function: `ILMU_API_KEY`, exact HTTPS `ILMU_BASE_URL`, `ILMU_MODEL`, verified `ILMU_API_PROTOCOL`, `AI_ENABLED`, `AI_PUBLIC_GUARD_READY`, and bounded output/timeout settings. See `client/.env.example`.
- With AI disabled or unconfigured, local recommendations still work. Do not enable public AI until provider compatibility and platform-level abuse controls are verified.

## Same-origin API strategy (auth-critical)

The auth session cookie is host-only with `Path=/api/auth` and `SameSite=Lax`,
so the browser must call the API same-origin:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://<render-service>.onrender.com/api/$1" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

- The `/api/(.*)` rewrite MUST be listed before the SPA fallback.
- The concrete Render URL is configured in Step 16 (not hardcoded anywhere).
- Auth responses are `Cache-Control: no-store`.

## Cross-origin auth considerations (Step 04)

Vercel (frontend) and Render (backend) are separate origins, so auth cookies
require `SameSite=None; Secure` (HTTPS-only) and a strict CORS allowlist with
credentials. CSRF protection and the option of custom domains or a same-origin
API proxy (to simplify cookies) are documented for Step 04. Refresh tokens stay
in httpOnly cookies; no long-lived secrets in LocalStorage.
