# Saved Promotions (Step 13)

Route: `/app/saved` (optional `?status=draft|ready|archived`, validated; anything else falls back to All).

Saved promotions live only in this browser. Nothing is published, synced or enforced at a real shop, and no sales are tracked.

## Storage

| Item | Location |
|---|---|
| Saved promotion records | LocalStorage `jual-lah:saved-promotions:v1` (existing versioned envelope `{ schemaVersion: 1, updatedAt, data }`) |
| Builder origin (where the current draft came from, accepted AI copy) | SessionStorage `jual-lah:builder-origin:v1` |
| Poster photos referenced by `posterSettings` | IndexedDB, see [POSTER-MAKER.md](POSTER-MAKER.md) |

Code: `client/src/features/saved-promotions/`
- `saved-promotion.schema.ts`: Zod schema
- `saved-promotions.repository.ts`: CRUD, freshness, search, sorting and the live hook
- `saved-promotions.service.ts`: builder ↔ record mapping, recalculation and origin handoff
- `SavePromotionDialog.tsx` and `SavedPromotionsPage.tsx`: the UI

## Schema (version 1)

`id` (UUID from `crypto.randomUUID`, never an array index), `schemaVersion`, `datasetVersion`, `campaignName`, `campaignDescription`, `primarySalesGoal`, `promotionBlocks` (the same validated block shape as the builder draft), `combinationMode`, `productReferences`, `productSnapshots`, `campaignPeriod`, `merchantConstraints` (target margin, baseline transactions), `evaluationScenario` (which blocks were evaluated plus the purchase scenario, so recalculation repeats the same check), `financialSnapshot`, `financialSnapshotTimestamp`, `marketingCopy`, `recommendationSource` (`manual` | `rule_based` | `ai_assisted`), `relatedPsychologyIds`, `relatedBusinessReferenceIds`, `posterSettings`, `status` (`draft` | `ready` | `archived`), `createdAt`, `updatedAt`.

The schema rejects `ready` unless the record has a sales goal, at least one block, and a calculation snapshot with status `calculated` plus its scenario. "Ready" means the plan was validated. It does not mean the offer is running anywhere.

Duplicate IDs in storage are rejected as invalid data.

## Repository API

`listSavedPromotions`, `getSavedPromotionById`, `createSavedPromotion`, `updateSavedPromotion`, `duplicateSavedPromotion`, `archiveSavedPromotion`, `restoreSavedPromotion`, `deleteSavedPromotion`, `getSavedPromotionSummary`.

Every write validates the whole list and calls `writeVersioned`. If validation or the write fails, it throws `SavedPromotionError` (`SAVED_WRITE_FAILED`, `READY_NOT_ALLOWED`, and so on), and the UI shows success only after the write returns. Corrupted JSON is reported as `SAVED_DATA_INVALID` and is never overwritten. The code never calls `localStorage.clear()`.

## Lifecycle

- **Save**: Profit Check, after a calculation, offers *Save Promotion* and *Create Poster*. The Builder offers *Save as Draft* for incomplete work. The dialog is explicit, guards against double submission, and keeps the builder draft.
- **Duplicate**: assigns a new ID and fresh timestamps, adds a localized "(copy)" suffix, and keeps blocks, references and copy. It stays `ready` only if products are still current; otherwise it becomes `draft`.
- **Archive / Restore**: Archive keeps the record. Restore returns it to `ready` only if it still passes the ready rules and its products are current; otherwise it returns as `draft`.
- **Delete**: requires confirmation and removes only that record. Poster photos that no other saved poster or the manual draft references are then removed from IndexedDB.
- **Edit**: loads the record into the builder draft (asks first if a draft exists). Saving again updates the same record.

## Financial snapshot freshness

The snapshot is a dated **historical** calculation (engine `shared-financial-engine`, version of `@jual-lah/shared`). `checkFreshness` compares product snapshots with current local products:

| Result | Meaning |
|---|---|
| `current` | Costs and prices unchanged |
| `outdated` | A cost or selling price changed; old and new values are listed |
| `needs_review` | A product was deleted or archived; historical names are kept and no replacement is invented |
| `not_calculated` | The draft has no calculation |

*Recalculate* re-runs the shared financial engine with the stored blocks and scenario against current products. It shows the previous and updated contribution and never changes the merchant's promotional price. If the result is no longer `calculated`, a ready record drops back to draft.

Regression fixture (synthetic, isolated test storage): Nasi Lemak 250/500 sen + Teh Ais 80/250 sen at a 650 sen bundle gives revenue 650, cost 330, contribution 320, margin 49.23% and savings 100. Raising the Nasi Lemak cost to 300 sen marks the record outdated, and recalculation gives a contribution of 270 sen.

## Search, filters, sorting

These are pure, immutable functions over the local list (`querySavedPromotions`), with no network.
- **Search**: name, description, product names, promotion ID and localized type name.
- **Filters**: All, Draft, Ready, Archived, plus promotion type.
- **Sorting**: recently updated, recently created, name A–Z and name Z–A.

## Dashboard

The *Promo Disimpan* card shows the real number of non-archived records and updates live after save, archive, restore or delete (same-tab event plus the cross-tab `storage` event). Corrupted or unavailable storage shows an error, never a zero. *Lihat Promo* goes to `/app/saved`.

## Backup

Backups stay at `schemaVersion: 1`, with two new optional sections: `savedPromotions` and `posterPreferences`.
- Older backups without these sections still parse. Importing one leaves current saved promotions untouched.
- Restore captures a recovery copy of all five keys and rolls them back if any write fails.
- **Photos are not included in JSON backups**, only their IDs. The import preview states how many photo references were found. Missing photos show up in the Poster Maker as "Photo missing" with instructions to re-add them.

## Limitations

- Browser-only storage: clearing site data removes records. Records do not sync between devices.
- Freshness compares costs and selling prices only. Changes to other product fields do not mark a record outdated.
- Recalculation uses no additional variable costs, matching the current Profit Check page.
