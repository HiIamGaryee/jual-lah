# Frontend-first migration status

- Migration 01: local workspace and static promotion knowledge — in progress until verification is complete.
- Migration 02: local products, profile, dashboard, settings and JSON backup — implementation and automated verification complete; browser verification pending.
- Migration 03: shared financial engine, local builder draft, restored builder/profit/compare, remaining active API removal — implementation and automated verification complete; browser verification pending.
- Step 13 saved promotions (`/app/saved`) and Poster Maker (`/app/poster`) — implementation and automated verification complete (mocked Canvas); real image output and browser verification pending. Step 14 (pitch deck) not implemented.
- Step 15 final QA — fixes applied and automated verification complete (244 client tests); browser, device and accessibility verification pending. See `FINAL-QA-REPORT.md`.
- Step 10 technical knowledge foundation and reference page implemented; source research remains incomplete (zero reviewed sources and zero verified business references).

The table below is the legacy roadmap and uses an older step naming scheme. The recovery audit in `audit-report.txt` records the verified implementation status; the migration status above takes precedence for current work.

# Jual Lah! — 16-Step Roadmap

| Step | Title | Status |
|---|---|---|
| 01 | Project Foundation (frontend + backend + shared, routes, design tokens, i18n, docs) | ✅ Completed |
| 02 | Reusable UI System (component library, layouts, motion patterns) | ✅ Completed |
| 03 | Public Experience (final landing page, about pitch deck, legal pages) | ✅ Completed (landing page + interactive demo; pitch deck lands in Step 14) |
| 04 | Google Authentication (GIS integration, token verification, sessions, protected routes) | ✅ Implementation + automated tests complete; live Google login pending credentials |
| 05 | Member Workspace, Onboarding & Settings (homepage dashboard, business setup, account settings) | ✅ Completed |
| 06 | Product Management (My Products: CRUD, archive, search/filter/sort, ownership) | ✅ Completed |
| 07 | Promotion Builder (deterministic profit calculation) | ⬜ Pending |
| 08 | Profit Simulator & Promotion Comparison | ⬜ Pending |
| 09 | Saved Promotions | 🟨 Delivered in Step 13 (local storage); browser verification pending |
| 10 | Knowledge Base Collection & Cleaning (permitted sources, verified references) | Technical foundation complete; source research pending |
| 11 | Intelligence Engine Rules (IF/ELSE decision rules, psychology matching, weighted scoring) | Rule-based MVP implemented; generation limited and research provisional |
| 12A | Dynamic Full Prompt, strict response contract, local preview | ✅ Implemented; provider unverified |
| 12B | Secure ILMU serverless boundary and AI experience | 🟨 Implemented with mocked tests; live provider and abuse guard unverified, public AI disabled |
| 13 | Poster Maker, Image Export & Saved Promotions | 🟨 Implemented with automated tests (mocked Canvas); real export and browser verification pending |
| 14 | Business References / pitch deck | ⬜ Not implemented |
| 15 | Polish, Accessibility & Performance | 🟨 Final QA fixes + automated verification; browser/device checks pending |
| 16 | Production Deployment (Vercel + Render + Atlas) | ⬜ Pending |

Step 01 is marked completed only after successful verification of all
installation, build, test, and live health checks (see root `README.md`).
