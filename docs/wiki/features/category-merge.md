# Category merge (delete with reassign)

*Hub: [mobile-app](../mobile-app.md) · related: [category-id-resolution](category-id-resolution.md),
[reference-data-screens](reference-data-screens.md), [settings-desktop-shell](settings-desktop-shell.md)*

`POST /categories/:id/merge` (body `{ targetId }`, editor role) moves everything behind a category to
another of the same type, then soft-deletes it — the way out of the `DELETE` 409. The categories
settings screen offers it as "Merge into another category". The H4, H5 and H11 context hints open the same merge sheet prefilled (similar pair, merchant seen in both at save time, unused category) — see [context-hints](context-hints.md).

## Entry points

- API: `apps/api/src/modules/categories/categories.service.ts` (`merge`), spec `categories.merge.spec.ts`
- Client action: `apps/mobile/src/stores/categoryStore.ts` (`mergeCategory`), `apps/mobile/src/services/categories.api.ts` (`mergeCategory`)
- Pure helpers: `apps/mobile/src/features/categories/categoryMerge.ts` (`mergeTargets`, `resolveServerCategory`, `CategoryMergeError`)
- Post-merge refresh: `apps/mobile/src/features/categories/refreshAfterCategoryMerge.ts`
- UI: `apps/mobile/src/components/settings/categories/CategoryMergeSheet.tsx`, opened from `CategoriesSettings.tsx`
- Local mirror: `apps/mobile/src/db/categoryRepository.ts` (`mergeCategoryInto` with `markPending: false`, `reparentMergedChildren`)

## Invariants
- One `$transaction`; nothing is half-moved.
- Budget allocations are **summed** — the merged category keeps the combined limit; `@@unique([budgetId, categoryId])` covers soft-deleted rows, so the target's row is looked up without an `isDeleted` filter.
- A system category is never a source (global rows; repointing would touch other accounts).
- Encrypted rows are refused (live encrypted expense, income, split or line item → 400), and an encrypted row is **never moved**, soft-deleted ones included: the repoint filters `encryptedPayload: null`, because the sealed payload still carries the old category id. Such a deleted row stays on the soft-deleted source, whose FK stays valid.
- Every repoint is scoped by `accountId` (via `expense: { accountId }` for child tables; children re-parenting too).
- **Every repointed row gets `updatedAt` set explicitly**, and the parent expenses of moved splits and line items are touched (`touchExpenses`) first. `/sync/pull` and the public changes feed select by `updatedAt > since`; without the bump other devices would never see the move. `syncVersion` is deliberately not bumped (a push of that row would then conflict).
- **Online only, never queued** on the client. It is a destructive bulk move; a copy replayed later would run against data the user never saw. Offline (`useConnectivityStore` `offline`, or a fetch with no status) → `CategoryMergeError('offline')` and nothing changes.
- **The client resolves both ids against `GET /categories` before calling** (`resolveServerCategory`: id, clientId either way, then name+type twin, then system key — never for a `default-*` seed). A local id is not proof of a server id (see [category-id-resolution](category-id-resolution.md)). A source the server has never seen is merged locally only, with the moved rows marked `pending` so their push carries the target; a target the server has not seen refuses (`targetNotSynced`).
- After a server merge the local mirror does **not** mark rows `pending` — the server already holds the result. Then the store pulls categories, and `refreshAfterCategoryMerge` force-hydrates transactions and reloads budgets (summed allocations exist only on the server; web has no local copy at all).
- The picker (`mergeTargets`) offers only live, same-type, non-self categories. A child of the source is allowed: the server makes it a root.
- UI gated on `canEdit`; the sheet is a `SheetDialog`, so the phone gets the `insets.bottom` rule and the desktop settings pane a centred dialog from the same component.

## Known gaps
- No undo. The server soft-deletes the source, so an undo is possible later, but the moved rows are not recorded.
- `UserSubscription`/`AnomalyAlert`/`PurchaseRequest`/`InstallmentPlan` category references are not repointed (FK stays valid on the soft-deleted source).
- Whether a source is a global system category is only known after the server list is fetched (local seeds are `isSystem` locally either way), so the action is offered and then refused with a message.

## History
- ABA-915 — API core (`POST /categories/:id/merge`), then the client: phone sheet, desktop dialog, the delete-409 offer; API fix for `updatedAt` on repointed rows and encrypted soft-deleted rows.
