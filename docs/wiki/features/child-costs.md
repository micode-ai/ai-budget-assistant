# Child costs

*Hub: [analytics-insights](../analytics-insights.md) · [api](../api.md) · related: [tags](tags.md),
[receipt-category-split](receipt-category-split.md), [display-currency-conversion](display-currency-conversion.md),
[offline-first-sync](offline-first-sync.md), [account-backups](account-backups.md),
[move-expense-between-accounts](move-expense-between-accounts.md)*

## What this is

Lets a parent see what a child costs: attribute a whole expense (several children split it equally
unless a share is edited) or individual receipt lines to a child, and read per-child totals in the
display currency. It also covers the 800+ child-benefit coverage figure, a shareable card and a
Pro-only PDF statement ("zestawienie") for a co-parent or a lawyer. Everything is deterministic —
**no model call anywhere**. Issue: [ABA-747](https://github.com/micode-ai/ai-budget-assistant/issues/785) (spec `docs/superpowers/specs/2026-11-11-child-costs-design.md`).

## Entry points

- Schema + migration `20261113000000_children` — `Child`, `ExpenseChild`, `ExpenseItem.childId`,
  `ProductChildRule`
- `apps/api/src/modules/children/` — `children.service.ts`, `children.controller.ts` (also hosts the
  line route `PATCH /expenses/:expenseId/items/:itemId/child`), `child-product-rules.service.ts`,
  `child-resolver.util.ts`, `child-statement.service.ts`, `child-statement.pdf.ts`
- `apps/api/src/common/utils/child-attribution.ts` — canonical attribution maths (`childCostSummary`,
  `benefitCoverage`); mirrored in `packages/shared-utils` and tested from
  `apps/mobile/src/features/children/__tests__/`
- `apps/api/src/modules/sync/handlers/child.handler.ts`, `expense-child.handler.ts`
- Mobile: `src/stores/childStore.ts`, `childSync.ts`, `src/db/childRepository.ts`,
  `src/features/children/` (`childCosts.ts`, `statementGate.ts`, `useChildAttribution.ts`,
  `useChildStatement.ts`, `bulkAssign.ts`), `src/components/children/` (phone + `desktop/`),
  `app/children/`, `app/settings/children.tsx`

## Key concepts

**Two attribution modes.** Whole-expense (`ExpenseChild` rows with a `share`; shares on one expense
sum to 1) and line (`ExpenseItem.childId`). A line's money is its amount with the receipt discount
folded in proportionally, the same folding as receipt category splits.

**One spend predicate, both sides.** `filterConsumption` on the device and `EXCLUDE_SPLIT_RECEIVABLE`
on the server drop `isSplitReceivable` (never `isDebt`); child totals additionally drop `isPlanned`
and soft-deleted rows (ruling R1: a planned expense is never spend).

**Suggestions.** Attributing a line writes a `ProductChildRule` keyed by `normalizeProductName`;
`POST /children/suggestions` offers it for matching lines of a later receipt. It is only ever a
suggestion the user accepts.

**800+ coverage.** The device recognises benefit income by description (`800+`, `800 plus`,
`rodzina 800`, `świadczenie wychowawcze`, case- and diacritics-insensitive), one payment per child
per month, and shows benefit received ÷ that child's spending in the same period.

**Device sync queue.** Child writes are the first consumer of the mobile `sync_queue` (the generic
`/sync` push is still unused for other entities). Line attribution replays through the REST `PATCH`
because the `expense_item` sync handler would wipe `canonicalName`. `/sync/pull` carries children and
expense links so a second device or reinstall sees them (ruling R7). The device also gained
`expense_items.server_known`, `line_discount` and `category_id` (ruling R9). The one-time backfill
of `server_known` on existing synced rows is gated by the `sync_metadata` key
`migration:expense_items_server_known_backfill` (`src/db/runOnce.ts`), so it does not rewrite the
table on every launch (ruling R14). A hand-added line whose push succeeds is re-keyed to its
server id and marked `server_known` at once (`adoptServerItemId`), not at the next launch.

**Undeliverable line changes (ruling R12).** A queued line change waits, uncounted, while its
EXPENSE is not on the server. Once the expense is there but the line is still not server-known (the
offline retry path sends no lines; a refetch replaces lines only when the server returns some), the
line may never become addressable. The drain then stamps the change as undeliverable
(`markLinesUndeliverable` — the first stamp is kept, no attempt is counted, because drains are
frequent and a later refetch may still adopt the line), lets the expense's other changes through
(they touch other rows), and drops it seven days after the first stamp (`UNDELIVERABLE_LINE_TTL_MS`)
with a `console.warn` carrying only a count. The Statement PDF gate does not wait for these rows:
`countStatementQueue` counts only changes in good standing and reports the undeliverable lines, and
the dialog says how many line attributions could not be sent and are not in the statement.

**Local `line_discount` equals the server's (ruling R13, revised by ABA-986).** R13 stored `null`
because the create request did not send OCR line discounts. Since ABA-986 `expenseStore.addExpense`
stores the scanned value AND sends it, so adopting the server's lines changes nothing. Line nets are
spread only the BASKET part of the receipt discount (`discount − Σ lineDiscount`) — see
[receipt-line-discounts](receipt-line-discounts.md).

**Statement PDF.** `POST /children/:id/statement` builds a bounded, paged PDF: summary, per-month
and per-category tables, an expense list and a receipt appendix. Receipts are fetched 20 at a time
with caps of 150 receipts, 40 MB in all and 3 MB per image (env-tunable); stored images are already
≤800 px (ABA-463) so there is no resampling dependency (ruling R10). A receipt photographed in several
parts ([long-receipt](long-receipt.md)) appears in the appendix as all its parts, in order, under the
same caps. Every page carries the localised
footer and the "data as of" stamp.

**Delete, archive and the encryption lock** ([ABA-800](https://github.com/micode-ai/ai-budget-assistant/issues/838)). `DELETE /children/:id` soft-deletes a child only
when nothing is attributed (live `ExpenseChild` on a live expense, live line `childId`, live benefit
income); otherwise 409 `CHILD_IN_USE` and the screen offers Archive. On an encrypted account every child
write needs `canEncryptFor(accountId)` — checked up front IN THE APP by `assertCanWriteChild` (`apps/mobile/src/stores/childStore.ts`; the API has no such check), which raises
`ENCRYPTION_LOCKED` (shown as "unlock in Settings → Security") instead of the old generic save error on
the web and an indefinitely queued change on a phone; when the tier cannot be read (offline) the check is
skipped and the phone queues as before. The screen names the account: children are per account, and a
list that changes with the account switcher read as lost data.

**Moving to another account** ([ABA-801](https://github.com/micode-ai/ai-budget-assistant/issues/839)). `POST /children/:id/move` takes a child with nothing attributed to an
account the caller can edit. The name travels in the target's form — plaintext for an open account,
ciphertext under the TARGET's key (`maybeEncrypt(..., targetAccountId)`) for an encrypted one; the server
stores `enc:<clientId>` there and never sees plaintext. Product rules are dropped (account-scoped). The local
`children` upsert follows `account_id`, or a moved child would come back into the source account on a phone.

**Category rule** ([ABA-802](https://github.com/micode-ai/ai-budget-assistant/issues/840)). `Child.categoryIds` claims expense categories; `applyChildCategoryRules` turns
that into `ExpenseChild` rows with `source = 'category'` so every consumer (totals, statement, coverage,
device sync) reads them unchanged. It never touches an expense a person decided about — a `source = null`
row, live OR soft-deleted, or a line with a child — and every manual write path (`setExpenseChildren`,
`setItemChild`, the `expense_child` sync handler) must write `source: null`, or the rule would undo a
person's removal. Applied after expense create/update/bulk and sync pushes, plus a daily cron for imports
and crons (`expenses/category-rules.cron.ts`). Split receipts are skipped on purpose.

The child engine stays its own (shares, soft delete), but what may be claimed is shared with vehicles and pets
(ABA-1057): `common/utils/category-rule-eligibility.ts`. Vehicles and pets also share the engine,
`common/utils/category-cost-rules.ts`.

## Invariants

- **No model call.** Attribution, suggestions and 800+ detection are rules. Nothing in this feature
  may add one.
- **`Child` stores only `name` (max 40), `color`, `archivedAt`, ids and timestamps** — no birth date,
  surname, photo or school. Children are archived, never hard-deleted from the UI; archived children
  keep attributions and can still produce statements.
- **`child.name` is tier-1 encrypted** (`ENCRYPTION_FIELDS.child`) and is **never logged, sent to
  telemetry, a model or the community layers.** On an encrypted account the server stores the
  placeholder `enc:<clientId>` and dedups by `clientId` (ruling R8); the device must never send the
  plaintext name on such an account (tagStore does — do not copy it).
- **Whole and line attribution are mutually exclusive per expense.** Switching asks for confirmation
  and the last action wins; bulk "Assign to child" skips expenses that have line attribution and
  reports the skipped count. A chip selection that goes stale while a card is mounted must not
  silently re-apply over line attribution.
- **Totals use the same spend predicate on device and server** (see above), and the PDF's
  by-category table splits a whole-attributed expense across its category splits exactly as the
  screen does.
- **Display currency.** Totals convert to `user.currencyCode`; an amount with an unknown rate is
  excluded and flagged `fxApproximate`, shown as "≈" — never summed unconverted.
- **Learned product→child rules are server-only and never applied silently.**
- **Receipt regeneration ("Extract items") carries `childId` by normalized product key** onto a new
  line whose key equals an old attributed line's; the rest are cleared and the user is told how many
  were lost.
- **The sync queue drain is pinned to the account** through an explicit `X-Account-Id` (a switch
  mid-drain must not send under the new account). Link and line changes for an expense not yet on the
  server wait without burning attempts — otherwise attempts run out and the next pull wipes the local
  links. A child adopted by name resolves to the server PK, not a second local id. The queue and the
  child tables are cleared on sign-out — in `logoutAction`'s `finally`, but only once the auth state
  says signed out (`signedOut`): a logout that throws earlier leaves the user signed in, and
  clearing then would drop their unsent child writes (ABA-748).
- **Any client id is resolved `OR:[{id},{clientId}]` and the resolved server PK is written.**
- **A cross-account move drops child attribution** (links and `childId`) — the children belong to the
  source account.
- **Backups export and restore children, links and line `childId`.**
- **Share card:** thin wrapper over `ShareImageCard`; the child's name is hidden by default (toggle),
  no merchant names.
- **Statement access:** `@RequireTier('pro')`, `ViewerBlockGuard` (editors only), and only
  `encryptionTier === 0` — otherwise 403 `{ code: 'ENCRYPTED_ACCOUNT' }`. Footer on every page
  ("Zestawienie sporządzone w aplikacji AI Budżet na podstawie danych wprowadzonych przez
  użytkownika"); no court headers, nothing "certified". It is a statement of what the user entered,
  not a legal document, and covers only what reached the server.
- **Pending gate.** The app flushes its sync queue and refuses to request a statement
  while anything for the account is pending (`statementGate.ts`), including expense and income
  deletes the server has not confirmed (`countPendingDeletes`, ABA-749, ABA-754) — they are gone from the stores, so the
  store snapshot cannot see them. Undeliverable line changes (see
  above) are reported in the dialog, never counted as pending — otherwise one unknown line would
  block the statement forever. Known window: see Known gaps.
- **Copy never says a child "costs too much" and never compares children.**
- **Repo rules that bite here:** schema change and migration in one commit; no runtime import from
  `@budget/shared-*` in `apps/api`; `logFireAndForget`; eleven locales; phone + desktop together.

## Known gaps

- No tier-upgrade re-encryption exists for any entity, so a plaintext child name created before
  E2EE was enabled stays plaintext until edited.
- An offline 800+ unmark can be reverted by a retry.
- Web "Extract items" waits for new lines sequentially.
- The reports `PdfGenerator` never draws its page footer (pre-existing, separate issue); the
  statement has its own footer.
- A line attribution whose line never reaches the server is dropped after seven days and is not in
  the statement (the dialog says how many).
- "Data as of" prints in UTC. The statement's receipt-id query is the first `= ANY(${array})` raw
  query in the codebase — smoke it on a real DB at deploy.
- Not built: a 50/50 co-parent ledger, bot and chat attribution, a What's New entry. Separated
  parents are advised to keep children on a personal account (user docs).

## History

[ABA-747](https://github.com/micode-ai/ai-budget-assistant/issues/785) (the feature). [ABA-748](https://github.com/micode-ai/ai-budget-assistant/issues/786) (a logout that failed before signing out no longer clears queued child data).
