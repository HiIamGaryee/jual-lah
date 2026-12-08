# Step 11 rule-based intelligence engine

## Scope and pipeline

The active `/app/recommendations` route uses local workspace details, actual LocalStorage products, static promotion and knowledge JSON, and the shared deterministic financial engine. The pipeline is: input validation and normalization; business, product, and objective analysis; candidate generation; local financial and stock evaluation; typed rule traces; relevant psychology/reference retrieval; hard constraints; weighted suitability; ranking; and a serializable context for Step 12. It sends no merchant data to AI or a backend.

The engine lives in `shared/src/intelligence/`, exported as `@jual-lah/shared/intelligence`. `client/src/features/recommendations/services/recommendation.service.ts` is the browser adapter. LocalStorage access stays in the existing product repository and builder draft store. The core engine accepts plain validated objects.

## Inputs and missing data

`recommendationContextSchema` validates the workspace UUID, canonical business category and sales goal, product IDs, optional target margin, contribution and budget limits, discount limit, transaction quantity limit, permissions, confirmed product pairs, customer tracking, genuine timing/reference-price confirmations, additional variable costs, and language. Unknown is `null`, distinct from zero and false. The UI requires a selected goal and products. It leaves the target margin and budget blank unless the merchant supplies them. A stated campaign budget requires a transaction limit before discounted candidates can be actionable; discount plus gift cost is multiplied by that limit. It does not invent customer demographics, demand, product complementarity, expiry, or stock.

The product provider supplies current active snapshots with integer-sen cost and price, stock, status and update time. Duplicate IDs are rejected; duplicate selections are collapsed. Archived products are omitted from new candidates. Known zero stock blocks an executable candidate; unknown stock adds a warning and removes operational evidence credit.

## Typed rules

Supported allowlisted fields: `businessType`, `primarySalesGoal`, `productCategoryIds`, `activeProductCount`, `complementaryProductsConfirmed`, `knownStock`, `productMarginBps`, `targetMarginBps`, `genuineTimeLimitConfirmed`, and `genuineReferencePriceConfirmed`. Supported operators: `equals`, `not_equals`, `greater_than`, `greater_than_or_equal`, `less_than`, `less_than_or_equal`, `includes`, `exists`, and `is_unknown`. `includes` applies to the canonical product-category array. The evaluator rejects unknown fields, invalid category/goal values, and type-incompatible operators. It supports nested `all`, `any`, and `not` groups without executing JSON as code.

Truth values are `matched`, `not_matched`, and `unknown`. In `all`, one false makes false; otherwise one unknown makes unknown. In `any`, one true makes true; otherwise one unknown makes unknown. `not` preserves unknown. A disabled rule returns `disabled`. The eight existing Step 10 rules remain `pending_review`; they execute as **provisional traces only** and contribute no scientific evidence points. There are zero reviewed rules and zero verified research sources. Arithmetic safety and promotion matching are enforced by code, independently of the provisional rules.

## Candidate coverage

The bounded generator evaluates P01 bundles, P02 BOGO, P05 add-ons, P06 quantity tiers, P07 free gifts, and a P01+P07 combined offer. It deterministically selects the first two merchant-selected products for a bundle and uses 80%, 85%, and 90% of their normal combined price, rounded to RM0.50. These steps are search discretization, not psychology claims or a default recommendation. Pair complementarity receives no confirmed credit unless the merchant explicitly confirms it. Candidate configurations use canonical builder field types and are evaluated with `evaluateTransaction` from the shared financial engine. Maximum: 200 unique evaluated configurations; output discloses truncation. Other P01–P30 mechanisms appear as input-required, conditional, deferred, or unsupported exploration entries, not fabricated executable configurations. This is not exhaustive optimization.

P06’s existing evaluator was corrected to read the canonical `product` field as well as its legacy `products` field. Its tier price is per unit. P07 compatibility metadata now permits **explicitly validated** combinations so P01+P07 can be evaluated and transferred. The ledger still prevents duplicate paid allocations and duplicate rewards.

## Hard constraints

A candidate cannot be actionable if the shared engine does not return `calculated`; contribution is below the merchant’s minimum; margin is below an entered target; discount exceeds an entered limit; discount plus gift cost across the entered transaction limit exceeds a promotion budget; known stock is insufficient; free products are disabled; stacking is disabled; or a below-cost offer lacks explicit permission and a budget with a quantity limit. Profit-goal discounts require a sales-volume assumption before becoming actionable. Unknown stock is reported, not converted to zero, and inventory-clearance candidates require actual stock information. Marketing expenditure is separate from ordinary profitable offers. Deferred rewards remain non-actionable until merchant assumptions and operations are provided.

When a candidate is transferred, the service reloads current products and static knowledge, reruns the recommendation, compares the current financial result, and rejects stale or missing candidates. The existing draft is not overwritten without a user choice. Adding to an existing draft rejects overlapping product references and builder conflict errors; replacing retains the established local draft schema and must persist successfully.

## Weighted scoring

Typed weights are financial 30, objective 25, product 15, psychology evidence 10, business context 10, operations 5, and business reference 5. The validator requires nonnegative weights summing to 100. Each available dimension is 0–100; weighted contributions sum to an unnormalized 0–100 suitability score. Missing evidence contributes zero and lowers the displayed coverage. The score is an engineering heuristic, **not a probability, forecast, effect size, or guaranteed business result**. Provisional psychology never earns verified-evidence credit. An official documented offer never earns financial-performance credit. Financial and ethical exclusions happen before scoring.

Ranking is deterministic: score, coverage, then stable candidate ID. The top five first diversify by promotion mechanism, then fill remaining places. Other candidates remain available for inspection. The context includes only relevant psychology and business references; current verified business references are empty.

## Step 12 contract and limitations

`RecommendationOutput` contains schema/dataset/engine versions, validated merchant context, current product snapshots, rule traces, actionable and excluded candidates, actual financial results, relevant psychology/reference records, unknown inputs, ethical restrictions, and bounded-search status. Step 12A now selectively assembles its local Full Prompt and strict response contract; see `docs/AI-PROMPT-ENGINE.md`. No AI endpoint exists.

Research remains incomplete: 40 psychology concepts, 31 promotion mappings and 8 rules are pending review; there are zero verified sources and zero verified business references. The present generator covers a small set of deterministic, builder-compatible mechanisms. It does not forecast sales, track customers, or guarantee demand. Browser rendering and responsive behavior were not visually verified in Step 11.

## Automated verification

Step 11 terminal verification passed: shared and client TypeScript checks; client ESLint; knowledge validation and drift check; promotion dataset check (30 definitions, 60 illustrative examples); 47 pure financial tests; 192 client tests across 19 files; and the frontend production build. The build emitted Vite's large-chunk advisory. React Testing Library output included React Router future-flag notices. No real browser or responsive visual verification was performed. No source research status changed.
