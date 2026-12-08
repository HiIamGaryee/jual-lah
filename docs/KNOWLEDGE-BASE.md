# Jual Lah Intelligence Engine — Knowledge Base Plan

The engine follows a fixed pipeline; every stage is deterministic TypeScript
except the single ILMU AI call:

```
Merchant Input
→ Input Validation
→ Business Context Analysis
→ IF / ELSE Decision Rules
→ Psychology Knowledge Matching
→ Promotion Strategy Selection
→ Business Reference Matching
→ Weighted Strategy Scoring
→ Dynamic Full Prompt Generation
→ ILMU AI API
→ Structured JSON Response
→ Deterministic Profit Validation
→ Final Promotion Recommendations
```

## Source policy

- Knowledge base research is planned around ten selected consumer psychology /
  purchasing-behaviour books and permitted public sources. No book content or
  source has been reviewed yet.
- Raw extracts live in `research/raw-data/` (git-ignored); cleaned, cited
  entries in `research/cleaned-data/`; citations in `research/references/`.
- Fabricated knowledge entries are forbidden.

## Explicit prohibitions

- No runtime web scraping.
- No fine-tuning.
- No vector database.
- No LangChain.
- No AI chatbot.
- Only knowledge relevant to the current prompt is included (retrieval by
  strategy/psychology tags, not the whole corpus).

## Financial authority

The AI provider is **never** authoritative for financial calculations. All
costs, discounts, margins and profit values are recomputed and validated by
deterministic TypeScript logic (integer sen) before any recommendation is
returned or persisted. If AI-suggested figures conflict with the deterministic
computation, the deterministic result wins.

## Promotion dataset (Step 07 — implemented)

The structured promotion knowledge now exists as the canonical dataset at
`server/src/knowledge/promotions.json` (version 2026.12.1): 30 promotions with
stable IDs/slugs, categories, sales-goal mappings, business suitability,
financial-model identifiers, configuration-field metadata for the dynamic
builder, compatibility/stacking metadata, risk flags and illustrative examples.
All psychology mappings remain **provisional** (`evidenceStatus: provisional`)
with no fabricated citations; verified source review happens in Step 10.

## Server layout reserved for this engine

`server/src/engines/` (decision + scoring), `server/src/knowledge/` (curated
entries), `server/src/prompts/` (dynamic prompt builders), `server/src/schemas/`
(Zod response validation).

## Step 10 actual status

The technical candidate dataset is in `shared/data/`, with Zod schemas in `shared/src/knowledge/` and generated frontend assets in `client/public/data/`. Counts: 10 metadata-only book profiles, 0 reviewed sources, 40 pending psychology concepts, 31 pending promotion mappings, 25 legacy aliases, 0 verified business references, 12 illustrative local examples, and 8 candidate decision rules. `knowledge-manifest.json` derives counts and checksums from validation. `/app/references` shows an honest empty verified section plus clearly labeled illustrations. Source research is incomplete because terminal DNS resolution failed. Step 11 local recommendations and Step 12A local prompt assembly exist; no AI provider integration exists.

## Step 11 rule use

Eight Step 10 candidate rules are executed as provisional, typed traces. They have no reviewed source and earn no psychology-evidence score. `shared/src/intelligence/` uses the static datasets without evaluating JavaScript expressions. All forty psychology entries and thirty-one mappings remain pending review; verified business references remain empty. See `docs/INTELLIGENCE-ENGINE.md`.
