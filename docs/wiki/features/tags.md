# Tags

*Hub: [api](../api.md) · id handling: [client-id-resolution](client-id-resolution.md) · related:
[expense-bulk-operations](expense-bulk-operations.md), [reference-data-screens](reference-data-screens.md)*

## What this is

Free-form, account-scoped labels on expenses and incomes, with a usage count for ordering. The
interesting part is identity: tags are created on the device, and for a long time the server never
learned the device's id for them, so no server-side tag link ever matched.

## Entry points

- `apps/api/src/modules/tags/tags.service.ts` — `create`, `findOne`, `update`, `remove`,
  `addToExpense` / `removeFromExpense` / `addToIncome` / `removeFromIncome`, `resolveExpensePk` /
  `resolveIncomePk`
- Schema: `Tag.clientId` (migration `20260530000000_add_tag_client_id`),
  `@@unique([accountId, name])`, `@@unique([accountId, clientId])`
- `apps/mobile/src/stores/tagStore.ts` — `createTag`, `syncFromServer`, `loadTags`
- `apps/mobile/src/stores/expenseTags.ts` — the tags of an existing expense: edit, offline removal, pull
- Tests: `apps/api/src/modules/tags/tags.service.spec.ts`,
  `apps/mobile/src/stores/__tests__/expenseTags.test.ts`

## Key concepts

**The device's id is the tag's `clientId`.** `tagStore.createTag` sends `clientId = local id`.
`tags.service.create` is an `upsert` on `(accountId, name)` — re-creating a same-named tag returns
the existing row instead of throwing — and adopts the caller's `clientId` only when the row has
none yet. `findOne` and the four link/unlink
methods resolve the tag AND the expense/income by `OR: [{ id }, { clientId }]` and write the
resolved server PKs into the junction, adjusting `usageCount` as they go.

**The pull converges on the device's id.** `syncFromServer` upserts each server tag under
`clientId ?? id`, so a tag created on this device keeps its local id, and then drops legacy
`pending` local duplicates whose name already exists as a synced tag.

**The Expenses tab loads tags on mount** (`useExpensesScreenData` → `loadTags()`); without it the
bulk tag picker was empty.

**Where a device keeps the links.** A phone reads them from SQLite `expense_tags`. The web has no SQLite, so
there the row itself carries `tagIds`, filled by the pull; in-memory `tagIds` on a phone may be partial.

## Invariants

**A create-upsert only ever adds tags, so a removal needs its own request.** The offline retry of an edited
expense goes through `POST /expenses`. A removed link therefore stays in SQLite as `is_deleted = 1` (a map in
memory on web) until `resendRemovedTags` has sent the set without it.

**The pull takes the server's set for a row with nothing unsent, removals included** (`adoptServerTags`). It
used to fill in only an empty row, so a tag removed on the web stayed on the phone for good. Hence every local
tag change must mark its expense `pending`, a bulk "Add tag" too, or the next pull undoes it.

**A link is stored under `tag.clientId ?? tag.id`**, the id `tagStore` gives the tag. Stored under the server
id, a link to a tag made on this device matched nothing (ABA-1118).

**A new tag is sent before the expense that names it** (`drainEntityQueue` first): the server skips a link to a
tag it does not have.

**Creating a tag with the name of a deleted one restores that row and gives it the new `clientId`**
(`tags.service.create`). Returning it still deleted made the device's new tag invisible everywhere
else (ABA-1071).

**Expense and income create and update resolve `tagIds` by server id or `clientId`**, like projects, so a tag
made offline links once it has been sent.

**After resolving a tag by id-or-clientId, use `existing.id` in the write, never the raw param.**
`update()` and `remove()` once called `findOne(accountId, id)` and then put the raw — possibly
clientId — `id` into the Prisma `where`, so editing or deleting a tag before its first round-trip
hit the wrong key (ABA-419). The same rule holds for every `resolve*Pk` helper in the codebase.

**The idempotent create never overwrites the `clientId` of a live tag.** The upsert's `update` branch is
empty; `create` writes the incoming `clientId` only onto a row that has none. Overwriting it let a
second device creating the same name take over the tag: the first device's id stopped resolving and
its references were orphaned until it pulled. The second device's own `pending` duplicate is dropped
by `tagStore.syncFromServer` on its next pull, since a synced tag of that name now exists (ABA-626).

**Children follow the same pattern.** Device-created children reconcile by `clientId` and the resolved server PK, and adopt-by-name — see [child-costs](child-costs.md).

## History

[ABA-1118](https://github.com/micode-ai/ai-budget-assistant/issues/1160) (tags editable on a saved expense, removals synced) · ABA-1071 (offline queue, see [offline-first-sync](offline-first-sync.md)) · ABA-167 (clientId reconciliation, idempotent create, local tag links on bulk) · ABA-419
(`tags.service.spec.ts`, and the `update`/`remove` raw-param fix it caught).
