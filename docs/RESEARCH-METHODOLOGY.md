# Step 10 research method

This repository separates a research candidate from a reviewed source and from a verified claim. The ten book profiles record the user's selected titles and authors only. They do not represent reviewed editions or processed book text.

## Pipeline

1. Discover an official publisher, author, open academic, university, or official campaign page.
2. Retrieve it only when public access is permitted; never bypass a paywall, login, CAPTCHA, or access restriction.
3. Record its title, author or organization, original URL, publication and access dates when available, source type, access status, usage notes, and limitations in `shared/data/sources.json`.
4. Read the actual source and check each proposed claim against it. A book description can establish subject matter, not an experimental result. A campaign announcement proves an offer existed, not that sales improved.
5. Summarize independently in short original words. Record source IDs on each supported psychology entry, mapping, or business reference.
6. Mark evidence as pending, source-supported, mixed, context-dependent, insufficient, or unsupported. Review replication and context limits. Do not invent confidence percentages or effect sizes.
7. Deduplicate IDs, normalized URLs, claims, and mappings. Preserve meaningful query parameters and original URLs.
8. Map to canonical P01–P30 IDs and stable business/sales-goal IDs. Label merchant examples `illustrative`.
9. Run `npm run knowledge:clean`, `npm run knowledge:validate`, `npm run knowledge:sync`, and `npm run knowledge:check`. The scripts are development-only; the deployed frontend does not scrape.

Source collection was attempted through terminal HTTP retrieval, but DNS resolution failed. No source was inspected or registered. The public source registry is empty. No copyrighted book text is stored. Research remains incomplete.
