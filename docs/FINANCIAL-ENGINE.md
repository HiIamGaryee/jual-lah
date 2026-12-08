# Jual Lah! — Financial Engine (Step 09)

## Current local-first implementation

The canonical browser-compatible engine is `shared/src/financial/`, exported as `@jual-lah/shared/financial`. The client validates request data in `client/src/features/profit/services/profit.service.ts`, reads current product snapshots from `jual-lah:products:v1`, loads the validated static promotion dataset, and passes plain objects into the engine. The core engine has no Express, MongoDB, Node file-system, network, or LocalStorage access. Legacy `server/src/engines/financial/` modules are compatibility re-exports and thin adapters to the same implementation.

The promotion dataset uses 14 distinct financial model identifiers across 30 IDs: 22 full evaluator paths, 3 conditional paths (P04, P19, P29), and 5 deferred or expenditure paths (P15–P18, P21). The registry also retains an unused fixed-amount-discount evaluator for compatibility. A registry entry indicates a calculation path, not that every merchant scenario has sufficient inputs. Missing and conditional inputs remain explicit statuses. Independent offers require selection of one offer for a transaction; alternative offers require a selected block; combined offers share the existing transaction ledger. An explicit percentage discount on already priced paid lines applies to their current line revenue, preserving the bundle-plus-discount regression fixture.

`npm run build` compiles shared and frontend only. The pure financial test file under `server/tests/financial-engine.test.ts` remains runnable without MongoDB; client integration tests exercise the same shared engine with local product snapshots. Financial output is contribution from entered costs, never a verified net-profit or demand forecast.

Deterministic TypeScript financial engine — the authoritative calculator for
every promotion mechanism. **AI is never the financial calculator**; the future
ILMU AI integration (Step 12) submits candidate configurations to this engine
for independent validation.

## Terminology

- **Untung (Contribution)** = selling revenue − entered variable costs for that
  transaction. NOT net business profit: rent, salaries, electricity, transport,
  platform fees and taxes may not be included.
- Localized disclaimer (all pages): *Anggaran untung berdasarkan kos yang
  dimasukkan. Perbelanjaan lain mungkin belum termasuk.*

## Monetary precision & rounding policy

- All money is **integer sen** (RM1.00 = 100). Percentages are **basis points**
  (10% = 1000 bps).
- Discounts round **half-up** to the nearest sen (`roundHalfUp`).
- Minimum required prices round **up** (`ceilSen`).
- Displayed percentages round independently of underlying money.
- Discounts applied to allocations sum exactly to the total.
- Safe-integer guards: sen ≤ RM 1,000,000 per line; quantity ≤ 1000;
  multiplication overflow throws (`FinancialInputError`).
- Negative inputs rejected at validation; negative *results* are legitimate
  (loss-making scenarios) and labeled as such.

## Formulas

| Metric | Formula |
|---|---|
| Normal merchandise value | Σ(normal unit price × paid qty) |
| Product cost | Σ(unit cost × delivered qty) — paid AND free |
| Total variable cost | product cost + entered additional costs + platform fee |
| Final revenue | post-override, post-discount payment (never negative) |
| Contribution | final revenue − total variable cost |
| Contribution margin | contribution / final revenue (null at zero revenue) |
| Break-even price | total variable cost |
| Target-margin price | ceil(cost / (1 − target − fee fraction)); null when denominator ≤ 0 |
| Customer savings | max(0, normal paid value − actual payment) |
| Volume compensation | ceil(baseline total contribution / promo contribution per tx) |

## Architecture

```
shared/src/financial/
├── financial.types.ts     # shared contracts (results, warnings, trace)
├── money.utils.ts         # rounding policy + safe-integer guards
├── contribution.utils.ts  # shared derivation layer (margin, break-even, warnings)
├── transaction-ledger.ts  # double-counting prevention (combined mode)
├── eligibility-engine.ts  # time windows (overnight-safe), groups, thresholds
├── financial-engine.ts    # orchestrator + volume compensation
├── simulation-engine.ts   # campaign totals + comparison indicators
├── evaluator-registry.ts  # 15 financial models → evaluators; 30-promotion map
└── evaluators/            # bundle, discount, quantity, reward, addon, threshold,
                           # custom-bundle, deferred-reward evaluators
```

## Canonical evaluation sequence (combined mode)

1. Load validated current local product snapshots (never take prices from promotion drafts)
2. Establish base transaction contents (explicit scenario)
3. Evaluate eligibility (time windows, groups, thresholds)
4. Apply product/package price overrides
5. Apply quantity tier pricing
6. Resolve qualifying add-ons (scenario decides acceptance)
7. Apply eligible line-level discounts
8. Apply eligible order-level discounts (thresholds on ORIGINAL value)
9. Resolve gift and reward eligibility (rewards never recursively qualify)
10. Include ALL delivered products in costs (paid + free)
11. Apply transaction fees and additional costs
12. Calculate final revenue and contribution
13. Validate stock (advisory only — never auto-deduction)
14. Return results + evaluation trace

## Promotion capability coverage (30 types)

| Support level | Promotions |
|---|---|
| **Full** (deterministic transaction calculation) | P01, P02, P03, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14, P20, P22, P23, P24, P25, P26, P27, P28, P30 |
| **Conditional** (scenario-dependent / range) | P04, P19, P29 (worst-case cost analysis; exact when selections supplied) |
| **Deferred** (future cost, not current-transaction) | P15, P16, P17, P18, P21 |

Deferred promotions: current transaction economics show normal prices; reward
cost is conditional exposure reported via warnings. Voucher face value is
NEVER subtracted from current revenue. Sample campaigns are expenditure, not
sales (margin undefined at zero revenue — reported as unavailable, never 0%).

## Stacking (Step 08 combination modes)

- **Independent**: each block evaluated separately; no forced price/cost
  combination. Revenue = sum of non-overlapping paid lines.
- **Alternative**: only the scenario's `selectedOfferBlockId` is evaluated.
- **Combined**: shared transaction ledger prevents double counting:
  a product's paid quantity allocates to exactly one block; conflicting fixed
  prices → `incompatible`; duplicate rewards → traced and rejected; discounts
  on overridden prices → warning.

## Result statuses

`calculated` · `conditional` · `requires_input` · `incompatible` ·
`unsupported` · `invalid` — plus contribution classification (positive /
break_even / negative / unavailable) and target-margin classification
(meets_target / below_target / unavailable). Unavailable metrics are `null`,
never zero.

## Volume compensation

`Boss perlu jual sekurang-kurangnya 67 set untuk menyamai untung 50 set pada
harga biasa.` — a mathematical requirement, explicitly not a sales forecast.
Zero/negative promotion contribution → cannot-recover result (no finite number).

## Verified examples

1. **Bundle (P01)**: Kopi (cost 300, price 700) + Kek (cost 500, price 900),
   bundle 1400 → normal 1600, cost 800, revenue 1400, contribution 600,
   margin 42.86%, savings 200. ✓
2. **BOGO (P02)**: coffee cost 300/price 700 ×(1 paid + 1 free) → revenue 700,
   cost 600 (BOTH items), contribution 100, margin 14.29%. ✓
3. **Gift (P07)**: bundle 1400 + gift cost 120 → cost 920, contribution 480,
   margin 34.29%. ✓
4. **Add-on (P05)**: burger 800 + teh add-on 150 → revenue 950, cost 570,
   contribution 380, margin 40%. ✓
5. **Volume**: baseline 50 × RM8 vs promo RM6 → 67 required, +17 (+34%). ✓

## API endpoints

All POST, Bearer-authenticated, origin-validated, strict-Zod bodies,
`Cache-Control: no-store`:

| Endpoint | Purpose |
|---|---|
| `/api/profit/evaluate` | One transaction evaluation (result + volume + trace). |
| `/api/profit/compare` | Up to 4 scenarios + descriptive indicators. |
| `/api/profit/simulate` | Campaign totals from merchant-entered transaction counts. |
| `/api/profit/simulate-simple` | Standalone simulator (products + proposed price). |

Products reload from MongoDB (owner-scoped batch query); archived/foreign/missing
products are rejected; client-supplied costs are never trusted.

## Future AI validation interface (Step 12)

Pipeline: AI candidate → Zod schema validation → product ownership validation →
canonical promotion validation → this engine's evaluation → risk
classification → merchant constraints → accept/reject. The engine is exposed
as internal service functions (`evaluateTransaction`) so the recommendation
module calls it directly — no HTTP self-calls, no AI in the calculation path.

## Known limitations

- Combined-mode stacking covers the common cases (price overrides, discounts,
  gifts, add-ons) with ledger exclusivity; exotic interleavings surface as
  `incompatible` rather than silently wrong numbers.
- Loyalty/voucher/referral evaluations are cycle-level scenarios only; no
  redemption tracking exists (honest warnings shown).
- Comparison indicators are descriptive (highest contribution, etc.) — never a
  universal "best"; differing product contents are flagged.
- Simulations use merchant-entered counts labeled as Andaian, never forecasts.

## Future AI candidate boundary

Step 12 may pass proposed promotion blocks through the same client financial service: validate typed field values and scenario → resolve IDs against the canonical static dataset → load current local product snapshots → execute the deterministic engine → accept or reject the candidate against merchant constraints. Any financial amounts returned by AI must be ignored. No ILMU request or credential is part of this migration.

## Step 11 compatibility correction

The P06 quantity-tier evaluator now accepts the canonical builder field `product` as well as the legacy test field `products`. Its tier price remains a **per-unit** price; no rounding or contribution formula changed. A deterministic server test covers two units at 500 sen each. Step 11 recommendations use the same shared engine, never a second financial formula.
