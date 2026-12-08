# Step 12A: local Full Prompt and response contract

Step 12A generates a provider-ready request locally from the current Step 11 recommendation result. No AI request, secret, endpoint, or server function exists yet. `shared/data/prompt-templates.json` is canonical; `knowledge:sync` generates the client asset and `knowledge:check` detects drift.

`promptService.generate` regenerates Step 11 output from current local products, checks snapshots and dataset version, loads the static template and decision rules, then calls `buildFullPrompt` from `@jual-lah/shared/ai`. The builder keeps `systemPrompt` separate from a delimited, untrusted JSON `userPrompt`. Product names and research text cannot become system instructions. It assembles 15 sections: AI role, merchant profile, products, objective, constraints, matched rules, psychology, verified references, candidates, deterministic finances, exclusions, ethics, responsibilities, language, and strict output contract.

The default limits are 20 products, 5 actionable candidates, 8 psychology entries, 5 verified references, 15 matched rules, 10 exclusion reasons, and 60,000 UTF-8 bytes. IDs are deduplicated. Optional context is reduced when needed; candidate finances, constraints, ethics, and output contract stay. Character and byte counts are exact for the assembled strings; token count is a rough characters/4 estimate, not a model limit or cost estimate. Explicit candidate IDs can select a valid alternative from Step 11's overflow list.

The strict version 1 Zod response schema permits narrative content and known identifiers, with at most five recommendations. It rejects unknown fields, including AI-supplied financial numbers. Semantic validation checks that each candidate was in the request, remains actionable, has exactly its canonical promotion IDs, and only cites attached psychology and verified reference IDs. It rejects stale product snapshots or changed financial results. A conservative copy filter rejects unsupported RM amounts, percentage claims, unconfirmed urgency/reference prices, guarantees, unconfigured free gifts, and HTML. Automated filters cannot prove every marketing claim; merchants must review copy before publishing.

`promptService.validateResponse` regenerates Step 11 output against current products before validation and attaches the current shared-engine financial result. It makes no network request. Synthetic responses in tests are fixtures, never presented as ILMU output.

The prompt includes only selected product and business fields needed for recommendations; product costs are commercially sensitive. Step 12A does not transmit or log the generated prompt. The preview is collapsed by default and supports local copy and JSON download. Current research has zero reviewed sources and zero verified business references; provisional psychology receives no verified-evidence credit.

Step 12B adds an inactive-by-default serverless boundary that rebuilds the trusted prompt and validates one provider response. The provider protocol and limits have not been verified live; see `docs/ILMU-AI-INTEGRATION.md`. The ILMU key remains server-side. No automatic publishing is implemented.

## Verification

The synthetic Nasi Lemak + Teh Ais Full Prompt is saved at `research/reports/step12a-synthetic-prompt.json`. It contains the actual generated system and user prompts for a 650-sen bundle and no real merchant data. Step 12A checks passed: 200 client tests, 47 pure financial tests, shared/client TypeScript, client ESLint, knowledge validation and drift, promotion data validation, and frontend production build. React Router emitted future-flag notices; Vite emitted a large-chunk advisory. Real-browser rendering was not verified.
