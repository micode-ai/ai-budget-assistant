# Offline-first writes and the sync queue

*Hub: [offline-sync](../offline-sync.md) · id handling: [client-id-resolution](client-id-resolution.md)*

## What this is

The mobile app writes to SQLite first and reconciles with the server afterwards. This page covers
the write/push convention, how `SyncService` is structured, and which entity types actually travel
through it — which is fewer than the code suggests.

## Entry points

- `apps/api/src/modules/sync/sync.service.ts` — `pushChanges`, `pullChanges`, `processChange`
- `apps/api/src/modules/sync/handlers/` — one file per entity, plus `index.ts`'s
  `SYNC_ENTITY_HANDLERS` registry
- `apps/api/src/modules/sync/sync-types.ts` — `SyncHandlerContext`, `SyncResult`
- `apps/mobile/src/stores/expenseSync.ts` — the client side of the expense pull/merge
- `apps/mobile/src/stores/hydrateTransactions.ts` — `hydrateTransactions`, `useHydrationStore`

## Key concepts

**Write local, queue, push.** A write lands in SQLite immediately and is queued via the `syncQueue`
table; the push happens when the network allows. `SyncService.pushChanges()` processes the
`changes[]` array in parallel batches of 3 (`SYNC_PUSH_CONCURRENCY`: each expense change holds a pooled connection in its own transaction, and prod has `connection_limit=10`; pull likewise runs its 16 reads in groups of 4) — enough to make a large resync fast without the
contention of unbounded parallelism.

**Handlers are plain functions, not providers.** Each `process<Entity>Change` is a standalone
exported function under `handlers/`, taking a uniform `(ctx, accountId, userId, change)` shape;
`SyncHandlerContext` bundles `prisma` and the domain services so nothing needs Nest injection.
`processChange` looks the entity up in `SYNC_ENTITY_HANDLERS` rather than growing a switch.
`processRelationChange` (the junction-table types) stays inline — its branches are thin,
near-identical upserts, not independently-evolving entities.

**Local-first tab hydration.** Every list-bearing surface (the home, expenses and analytics screen
hooks, the account switcher, `DatabaseProvider`, the auth session actions) calls
`hydrateTransactions()`. It runs `loadExpenses` then `loadIncomes` **sequentially** and exposes
`useHydrationStore.isHydrating`; its own in-flight promise collapses many parallel callers into one
cycle, except that a forced call never joins a non-forced one. Each load reads SQLite first and sets `isLoading: false` at once, so a tab paints from the
local copy, then pushes pending rows and pulls. The pull is skipped inside a 30-second per-account
window (`EXPENSES_SYNC_SKIP_WINDOW_MS`, `INCOMES_SYNC_SKIP_WINDOW_MS`) unless called with
`{ force: true }` — pull-to-refresh and Settings → Data "Sync now" force it. The expense merge runs
in phases: dedup the categories/projects to upsert, decrypt all rows in parallel, build entities in
JS, then ONE `withTransaction` for every write; the `loadCategories` + `loadProjects` refresh that
follows is awaited. `categoryStore` remembers seeded accounts in a module-level set so later loads
skip the seed-and-patch pass. On web, `hydrateTransactions` additionally refreshes the wallet
summary from the server. An empty list shows a spinner while loading and the "add your first…"
state only once loading has finished.

## Invariants

**Hydrate expenses and incomes one after the other, never in parallel.** Both block the JS thread
on the single SQLite connection; run together, local reads went from about 65 ms to a spiky 65–600
ms. The server calls inside each do not contend — only the local-read phase does.

**Await the post-merge category/project reload.** Fire-and-forget made it contend with the next
hydrate cycle in the background.

**An expense is `synced` only when the server acknowledged it (ABA-749).** `syncPendingExpenses`
used to mark the row synced on any error, so an expense whose create failed never reached the
server. Now a transport failure, timeout, 401, 429 or 5xx leaves it `pending`; any other 4xx refusal makes it
`error` (ABA-1102, below). A row the server never acknowledged (no `serverId`) resends its
receipt lines with it, and the API writes lines on the upsert's update branch only when the row has
none — the first push may have landed with only its response lost.

**An expense delete is `pending` until the server confirms it (ABA-749).** `deleteExpense` marks the
soft-deleted row synced on success; otherwise `syncPendingExpenseDeletes` resends it at the end of
every `syncPendingExpenses` (after the creates, at most 20 per pass), a 404 counting as done. The
pull skips server rows whose local copy is a pending delete — it used to re-insert an expense deleted
offline. A one-time migration (`expense_pending_deletes_baseline`) marked the pre-ABA-749 history
synced: back then a pull re-inserted anything the server still had, so those rows were settled.
**Incomes follow the same two rules since ABA-754:** `syncPendingIncomes` marks a row synced only on
an acknowledged push (the retry test is the shared `stores/syncRetry.ts`), and `syncPendingIncomeDeletes`
(`stores/incomeSync.ts`) resends pending income deletes at the end of every pass, the pull skipping
them, with its own baseline migration (`income_pending_deletes_baseline`). A transfer's linked income
is soft-deleted as already `synced`: the server deletes it with the transfer, whose own queue retries.

**A pull never overwrites or deletes a row the server does not have in its current form (ABA-1102).**
`stores/pullProtection.ts` holds the rules for expenses and incomes alike:

- The push is awaited before the list is requested, at most 10 seconds (`settlePush`), and the wait
  ends on an account switch. A list requested beside the push still holds the old values.
- `protectedRowIds` compares the rows' sync markers read before the request with those read at the
  merge: a row that is not `synced`, or was written in between, is skipped with its lines, splits and tags.
- **A refused row is `error`, never `synced`.** The next pull deletes a `synced` row the server does not
  list, so marking a refusal synced lost it. The chip shows `error` rows; only a forced load resends
  them (`retryRefused`), and an edit makes the row `pending` again.
- **A `synced` expense with no `serverId` was never acknowledged**: `addExpense` stores the row as synced
  while its first push runs. Absent from the list, it goes back to `pending` instead of being deleted.
- The list is capped, newest first. When `pagination.total` exceeds the rows returned, a local row at or
  before the oldest returned date is not deleted (`truncatedBefore`).
- An answer to a push settles the row only if it was not edited or deleted meanwhile
  (`changedDuringPush`); `updateExpenseInDb` / `updateIncomeInDb` never touch a deleted row.
- On web the store is the only copy, so unsent rows are carried over the server's list (`keepUnsentInMemory`).

**A retry of a create carries all the first push did (ABA-1107).** `stores/expenseResend.ts` builds it for a
row with no `serverId`: receipt, lines, category split, trip shares. Native reads them from SQLite; what no
table holds (scan token, merge target, an income's project) and, on web, all of it comes from
`stores/unsentCreates.ts`, in memory only. A new field on the create goes there too, or an offline create loses it.

- The API must accept the repeat: lines and splits are written on the update branch only when the row has none,
  because the first push may have landed with its response lost.
- Trip shares the server would refuse (exact shares no longer matching the amount) are left out: the refusal
  is a 500, which would hold the whole row back on every sync.

**Web remembers a delete until the server confirms it (ABA-1107).** `stores/webPendingDeletes.ts` keeps the ids
per account in browser storage; the pull treats them, and those confirmed after the list was requested, as
protected rows. A final refusal drops the id, so the row is shown again.

**A resend says what was cleared (ABA-1102).** For a row with a `serverId` an empty field goes as `null`:
`undefined` left the old value on the server, and the pull restored it. A new column a user can clear
belongs in both retry payloads. The API defaults the payer on the create branch only.

**A successful online edit is marked `synced`** when it was the row's only unsent change. Left pending,
the whole row was sent again later, over newer changes from another device.

**The income of a counted transfer (`transfer-income-…`) is never pushed or protected.** The server creates
it with the transfer and refuses it on `POST /incomes`, whose `localId` must be a UUID.

**A failed push while offline is logged with `console.warn`, never `console.error`.** It is an
*expected* outcome: the row stays `pending` and re-syncs later. RN's dev LogBox renders any
`console.error` as a blocking full-screen red overlay, which users perceive as an offline-add
crash. Only genuine local-SQLite failures stay `console.error`. The `no-console` ESLint rule allows
both, so nothing catches a regression here but review.

**`processBudgetChange` and `processCategoryChange` deliberately reject the change.** Budgets and
categories go through their own REST endpoints, not this queue, so such a `SyncChange` should never
be emitted. They log an error and return `status: 'error'` — the previous silent `status: 'success'`
no-op would have marked a real change synced on the client while the server discarded it. Do not
"fix" the error return by implementing persistence unless those entities genuinely need queue sync;
the REST endpoints are the source of truth.

**Add a new sync entity as its own file plus a registry entry**, not another private method on
`SyncService`.

**Keep in-memory rows when a server fetch throws; clear them only on a successful empty response.**
A throw means offline, or a fire-and-forget create that has not landed — a just-scanned receipt
404s for a moment. A genuine delete still propagates through the empty-success path.

**A `{ force: true }` call never collapses into a non-forced cycle.** Arriving while a non-forced
hydrate runs, it queues one forced follow-up cycle behind it, shared by every forced caller that
arrives meanwhile. Handing back the in-flight promise dropped the force, so pull-to-refresh or
"Sync now" during a background hydrate pulled nothing new (ABA-626).

- **A bulk edit releases its rows once the server confirms the whole group (ABA-1115).** Rows left `pending` are
  skipped by every pull and later resent whole, over what another device changed since. `bulkAcknowledge.ts` marks
  them `synced` only when `updated` equals the number sent, `complete` is true (no category or tag was unknown to the
  server), the row had nothing else unsent and was not edited meanwhile. Otherwise they stay queued.
- **Every push write is scoped through the caller's account.** Relation rows carry no `accountId`,
  so a link delete matches `{ id, <parent>: { accountId } }` and a link create first checks that
  every referenced expense, income, tag, project or category (or a system category) is in the
  account; an expense item is looked up through `expense: { accountId }`. A row outside the account
  answers `Entity not found` like a missing one and is never returned as conflict `serverData`
  (ABA-708).

**`initializeDatabase` runs once per process** (memoised in `client.native.ts`, cleared on failure); both `useAppBootstrap` and `DatabaseProvider` call it on a cold start. Expenses carry `idx_expenses_account_date` for the list read (ABA-909).

## Tags and projects (ABA-1071)

`stores/entityQueue.ts` stores each tag or project create, update and delete in `sync_queue`
(`db/entityQueueRepository.ts`) and replays it through the REST routes, not `/sync/push`: the routes
resolve `clientId`, keep ciphertext in step, and the project push handler has no `isArchived`.
`drainEntityQueue` runs after each change, from `loadTags` / `loadProjects`, before
`syncPendingExpenses` and from "Sync now". Web has no database, so it sends at once.

- **A pull skips a row with a queued change, and a row changed while its request was in flight**
  (`trackEntityChanges`). Without the second rule a list requested before a delete brings the row
  back for good, because later lists never mention a deleted row.
- **A queued change with an encrypted field reads the account tier before sending, however it was
  made**, and waits when the account is encrypted and the key is not loaded. It then encrypts with
  that answer (`setTierCache`): `getAccountTier` reads a failed request as tier 0.
- A transport failure, 401, 408, 429 or 502–504 stops the drain. Any other refusal counts an attempt
  and holds back only that row; after ten the change is dropped and the next pull restores the
  server's copy. A delete answered 404 is done, and drops the row's earlier queued changes.

## Pending-sync status chip (ABA-722)

`PendingSyncChip` (settings hub and Settings → Data, phone and desktop pane) shows "Waiting to sync: N"
from `db/pendingSyncRepository.ts`, which counts rows with `sync_status IN ('pending','error')` per entity
table (expenses, incomes, account transfers, currency exchanges, budgets, investment transactions).
The pure rule is `features/syncStatus/pendingSyncSummary.ts`. Tap offers "Sync now" via `runManualSync`.

- **The chip counts `sync_status` rows of `PENDING_SYNC_TABLES` plus the child-cost, tag and project rows of `sync_queue`**
  ([ABA-994](https://github.com/micode-ai/ai-budget-assistant/issues/1037)) — child costs are the queue's only user, and before that a queued child write was
  invisible. A queue row counts while `attempts < CHILD_QUEUE_MAX_ATTEMPTS` (the drain drops it after; the queue
  constants live in the pure `db/childQueue.constants.ts`, since store tests mock `childRepository` whole);
  rejected once = failed. "Sync now" (`runManualSync`) also drains the current account's child queue.
  A new entity synced through the queue must be added to this count, or it is invisible again.
- **A pass sends every pending expense and income on the device**, not only the open account's list: `unsentOutsideStore` adds rows of
  other accounts and planned expenses, each posted with its own `accountId` (ABA-1095). The chip counts them all, so before that it
  stayed at "6" online, right after a sync. Rows younger than a minute wait: their first push may be in flight.
- Budgets, transfers, exchanges and investments are counted for all accounts but still sent for the open one only.
- Failed (`error`) rows show at once; `pending` rows only after 5 minutes, so brief offline stays quiet.
- **Soft-deleted rows are never counted** (`is_deleted = 0` in `loadPendingRows`). A delete is sent once at delete time and its row is never marked synced afterwards, while the push loops skip `isDeleted` rows, so every deleted row stays `pending` forever — counting them showed "Waiting to sync: 52" right after a successful sync ([ABA-729](https://github.com/micode-ai/ai-budget-assistant/issues/766)). The count must equal what a sync would upload. Since ABA-749 a failed expense delete stays `pending` and is resent, but the chip still does not count it; the same holds for income deletes since ABA-754.
- Web renders nothing: the SQLite mock returns no rows. Contract: `docs/contracts/pending-sync-status-indicator.md`.

## Known gaps

- `pullChanges`' merge writes `categoryId: serverCategoryId || localExpense?.categoryId`, so
  clearing a category on another device never propagates — the fallback keeps the local value.
- `useTransferQueueAutoFlush` pushes transfers, expenses and incomes when the connection returns or the app
  comes to the foreground; the other queues still wait for their screen.
- On web an unsent row lives in memory: a page reload or an account switch before the push loses it.
- After an app restart a retry goes without the scan token, the merge target and an income's project.

- On web a failed tag or project write is logged and not retried.
- A queued tag or project change that fails with 500 is dropped after ten drains (a rename onto a taken name is the usual cause).
- Moving a single expense to another project (`setExpenseProject`) still sends once and is not retried.

**First consumer of `sync_queue`:** child writes drain through the device queue, pinned to the account by an explicit `X-Account-Id` — see [child-costs](child-costs.md).

## History

ABA-152 (parallel batches of 10) · ABA-157 (warn, not error) · ABA-356 (the first real test
coverage for the handlers) · ABA-423 (budget/category changes reject instead of silently
succeeding) · ABA-468 (the 990-line service split into per-entity handler files) · ABA-708 (account scoping on relation and line-item writes) · ABA-722 (pending-sync chip) · ABA-749 (expense push and delete retry) · [ABA-754](https://github.com/micode-ai/ai-budget-assistant/issues/792) (the same for incomes) · [ABA-1102](https://github.com/micode-ai/ai-budget-assistant/issues/1145) (pull protection, refused rows, cleared fields) · [ABA-1107](https://github.com/micode-ai/ai-budget-assistant/issues/1150) (splits, shares and web deletes).
