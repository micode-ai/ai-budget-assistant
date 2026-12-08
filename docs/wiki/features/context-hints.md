# Context hints

*Hub: [mobile-app](../mobile-app.md) · related: [feature-catalog](feature-catalog.md) ("For you"),
[first-week-card](first-week-card.md), [home-screen](home-screen.md), [merchants](merchants.md),
[merchant-category-rules](merchant-category-rules.md), [category-merge](category-merge.md),
[account-transfers](account-transfers.md), [subscription-manager](subscription-manager.md),
[exchange-rate-alerts](exchange-rate-alerts.md), [wallet-currencies](wallet-currencies.md),
[receipt-split](receipt-split.md), [report-periods](report-periods.md),
[saved-transaction-views](saved-transaction-views.md)*

## What this is

A small, dismissible one-line suggestion drawn **inside an existing screen** when the data on that
screen makes a feature directly useful, and opening that feature with the specific thing already
filled in. Step 6 of the feature-discoverability work (after the catalog, "For you", the Plan tab and
the first-week card): those are places to go; a hint is about the thing in front of the user. Phone
and desktop web (≥1024) ship together. Design: `docs/superpowers/specs/2026-12-05-context-hints-design.md`.

Wave 1 (built) is the mechanism plus five hints; wave 2 (built) adds nine more. All fourteen:

| # | Hint | Decided | Where | Opens |
|---|---|---|---|---|
| H1 | "All accounts together" row | device | first row of the `AccountSwitcher` menu (phone hero, desktop top bar), from two counted accounts; permanent, no ✕ | `/all-accounts` |
| H2 | "This account only." | server (`otherAccountsActive`) | caption under `IncomeExpensesCard` (phone widget, desktop focus column) | `/all-accounts` |
| H4 | Similar categories → merge | server (`similarCategories`) | above the list in Categories settings; under the later row of the pair in the Analytics category breakdown (phone `CategoryBreakdown`, desktop `BreakdownCard`/`BreakdownGrid`) | `CategoryMergeSheet` with source **and** target preselected |
| H6 | Merchant variants | device | under the merchant filter (phone `ExpenseFilterBar`, desktop `FacetRail`) | `MergeMerchantsModal` prefilled |
| H7 | Move the rest | device | on the expense detail after a save that changed the category | `ReapplyMerchantRuleModal` for that merchant |
| H3 | Second account's first transaction | device, from server facts | post-save, top slot of the landing screen (home `homeTop`, transactions `transactionsTop`, phone and desktop) | `/all-accounts` |
| H5 | Same merchant in the other category of a similar pair, at save | device, from the H4 pairs | post-save, same top slots as H3 | `CategoryMergeSheet`, both sides preselected |
| H8 | Mirror pair → transfer | server (`mirrorPairs`) | expense detail (phone route, desktop `ExpenseDialog`), income detail (`incomeDetail`), wallet top (`walletTop`) | `MirrorTransferSheet` ("Record as a transfer" / "Edit before saving" → `/wallet/transfer` prefilled) |
| H9 | Monthly charge → track as subscription | server (`recurringCandidates`) | expense detail; Plan tab Subscriptions section (`planSubscriptions`) | `/subscriptions/new?name&amount&detectedFrom&currencyCode` |
| H10 | Several currencies → rate alert | device | under the wallet currency cards (`walletCurrencies`) | `/wallet/rate-alerts` |
| H11 | Unused category | server (`unusedCategories`) | caption under the row in Categories settings (`categoryRow`) | `CategoryMergeSheet`, source preselected |
| H12 | Report scope | device | beside `ReportScopePicker` on the reports screen | switches the screen's scope to all accounts (nothing generated) |
| H13 | Shared receipt → split by item | device | expense detail | `/expense/split?expenseId` |
| H15 | Merchant booked on another account → move this expense | server (`otherAccountMerchants`) | post-save top slots (decided before H3) and the expense detail (phone route, desktop `ExpenseDialog`) | `expenseStore.moveExpense` to that account (ABA-948) |
| H14 | Same filter again → saved view | device | computed in `SavedViewsBar`, but drawn by the host BELOW the filter controls (`onHintNode`): top of the desktop content column, between `ExpenseFilterBar` and the list on the phone (`savedViews`) — never above the facet rail or filter chips, which it would shift on the tick that triggers it (ABA-929) | the bar's existing inline save field |

## Entry points

- `apps/mobile/src/features/contextHints/` — `hintTypes.ts` (`HintId`, `HintSlot`, `HintCandidate`,
  `HintSilence`, `hintKey`), `selectHint.ts` (one per screen: first non-dismissed, non-silenced
  candidate — candidate order is priority), `hintSilence.ts` + `useHintSilence.ts`,
  `contextHintsLoader.ts` + `useContextHints.ts` (the server answer), `countedAccounts.ts`,
  `contextHintConstants.ts`, and one module (+ hook) per hint: `homeTotalHint.ts`/`useHomeTotalHint.ts`
  (H2), `similarCategoriesHint.ts`/`useSimilarCategoriesHint.ts` (H4), `merchantHints.ts` with
  `useMerchantVariantHint.ts` (H6) and `useMoveTheRestHint.ts` (H7). H1 is drawn directly in
  `apps/mobile/src/components/AccountSwitcher.tsx`.
- `apps/mobile/src/components/shared/ContextHint.tsx` — the presentational primitive: one sentence,
  one action, an optional ✕ (`variant` `card` or `inline`). It never decides whether to show.
- `apps/mobile/src/stores/contextHintStore.ts` — the dismiss ledger, MMKV id `context-hints`,
  keys `hintId:subject`; `reset()` and `resetContextHintsSession()` run in `logoutAction`.
- `apps/mobile/src/components/merchants/MerchantActionsHost.tsx` + `MerchantVariantHint.tsx` — let
  the transactions screen, `FacetRail` and the expense detail open the merchant merge and re-apply
  sheets that used to live only in Merchants settings.
- Server: `apps/api/src/modules/insights/context-hints.service.ts` (`GET /insights/hints` in
  `insights.controller.ts`) and the pure detector `context-hints.util.ts`
  (`findSimilarCategoryPairs`, `normalizeCategoryName`). DTO: `packages/shared-types/src/dto/hints.ts`.
- Wave 2 modules in the same folder (pure decider + hook each): `postSaveQueue.ts` (the
  `PostSaveHint` item, `claimPostSave`, `releaseClaimedPostSave`, `postSaveDismissed`),
  `postSaveHints.ts` (H3 `secondAccountFirstHint`, H5 `mergeAtSaveHint`), `queuePostSaveHints.ts`
  (`snapshotHintsAnswer` + `queuePostSaveHints`, called by the six save paths: manual, voice and
  receipt expense and income), `usePostSaveHint.ts`; `pickScreenSlot.ts` (screen orders);
  `mirrorTransfer.ts` + `runMirrorTransfer.ts` + `useMirrorTransferHint.ts` +
  `openMirrorTransferForm.ts` (H8); `recurringHints.ts` + `useTrackSubscriptionHint.ts` (H9);
  `deviceHints.ts` (H10 `rateAlertHint`, H12 `reportScopeHint`, `walletReadyFor`) with
  `useWalletHint.ts` and `useReportScopeHint.ts`; `unusedCategoryHint.ts` +
  `useUnusedCategoryHint.ts` (H11); `transactionsReady.ts` (`transactionsReadyFor`, H3 and H11);
  `splitReceiptHint.ts` + `useSplitReceiptHint.ts` (H13);
  `savedFilterHint.ts` + `useSavedFilterHint.ts` (H14); `expenseDetailHint.ts` +
  `useExpenseDetailHint.ts` (the expense detail's arbiter).
- `apps/mobile/src/components/shared/PostSaveHintSlot.tsx` — draws H3/H5 in a landing screen's top
  slot (plus the H5 merge sheet). `apps/mobile/src/components/contextHints/MirrorTransferSheet.tsx` —
  H8's confirm sheet. `apps/mobile/src/components/plan/PlanSubscriptionsHint.tsx` — H9 on the Plan tab.
- `apps/mobile/src/stores/accountTransferActions.ts` — `addTransferAwaitedAction`, exposed as
  `walletStore.addTransferAwaited` (H8 only). `apps/mobile/src/hooks/useTransferForm.ts` and
  `features/wallet/transferPrefill.ts` — the transfer form's optional prefill; with both mirror ids
  it submits through `runMirrorTransfer` instead of `addTransfer` while `mirrorPairForSubmit` still
  holds. `expenses.api.ts`/`incomes.api.ts` `getExpense`/`getIncome` take `{ accountId }` to pin
  `X-Account-Id` (H8's re-read), like their deletes.
- Server detectors in `context-hints.util.ts`: `findMirrorPairs` + `isPairCoveredByTransfer` (H8),
  `findRecurringCandidates` (H9), `findUnusedCategories` (H11).
- i18n: `contextHints.*` in all eleven locales.

## Key concepts

**Slots and one per screen.** Each candidate names its slot; `selectHint` returns the first candidate
that is neither dismissed nor silenced. A ✕ writes `hintId:subject` to the ledger forever, so a new
subject of the same hint can still appear (another category pair, another merchant). Subjects: H2 the
account id, H4 the category pair, H6 the merchant fingerprint, H7 the normalized merchant
(`trim().toLowerCase()`, the merchant-rule key).

**Silence.** The demo account shows nothing. A write hint (H4, H6, H7) is hidden when
`accountStore.canEdit()` is false (viewer, archived trip); H2 is read-only and stays. A screen
drawing the first-week card or an anomaly alert, and a What's New spotlight session, silence every
hint except a `permanent` one (H1). "Anomaly alert" means the anomaly-alerts feature only
(`docs/wiki/features/anomaly-alerts.md`) — the desktop dashboard passes its unread alerts. The
phone Analytics screen's QuickInsights "+30 % vs 3-month average" list is NOT an anomaly alert and
does not silence H4 (that screen draws no anomaly-alert cards, so it passes nothing, like desktop).

**The server answer.** `useContextHints()` loads `GET /insights/hints?from&to&exclude` at most once
per account, range and exclude list per session (the claim key is `accountId|from|to|sortedExclude`): `from`/`to` are the current account's financial month (the same
`useFinancialMonth` window as the home income/expense card, sent as local days), `exclude` is the
all-accounts exclusion list (`resolveExcludedAccounts`). It waits until the current account's
transactions have settled (`firstWeekProbesSettled`), so it never joins the dashboard's first burst
(web proxy limit). The answer is stored only under the account it is stamped with; a response for
another account counts as a failed load. A new range for the same account (a month rollover or a
financial-month anchor change in a long session) asks again: the old range's answer is hidden at
once, and a late answer for the replaced range is dropped. A failed load stores nothing and is not
retried this session; `invalidateContextHints()` (after a confirmed category merge) and sign-out forget every
answer.

**Server caching and detection.** Free on every tier, no LLM, deterministic.
- `similarCategories` (account part): cached through
  `buildChatCacheKey('hints', accountId, version, currencyCode, '{}')`, TTL 600 s — every
  expense/budget/category write bumps the version. An account with `encryptionTier >= 1` returns
  `[]`, checked **before** any cache read.
- `otherAccountsActive` (user part): key `hints:user:{userId}:{accountId}:{from}:{to}:{excludeHash}`,
  TTL 600 s, where `excludeHash` is the first 16 hex chars of the sha1 of the sorted exclude ids —
  whether another member account of the user (not the current one, not excluded, `encryptionTier < 2`)
  has a non-planned expense or an income in the range. It may lag a write by up to the TTL (accepted).
  The tier rule is the one `AllAccountsService` uses (only tier >= 2 is left out of the all-accounts
  total), so H2 fires exactly when that total would differ. `exclude` may arrive as a comma list or a
  repeated param (`parseExcludeParam`).
- H4 rule: two categories of the same type are a pair when their names are equal after normalisation
  (diacritics, case, emoji/punctuation, whitespace), or when at least **3** merchant keys
  (`trim().toLowerCase()`) appear in both and those merchants cover at least **60 %** of the smaller
  category's rows. The direction is smaller into larger (tie broken by id); pairs are ranked (same
  name first, then by shared-merchant count) and each category appears in at most one pair. The
  response names at most two shared merchants for the copy.

**Wave 2 server parts.** `getHints` now returns three parts, each cached 600 s:
- **Account part** — `similarCategories`, `recurringCandidates`, `unusedCategories`, keyed
  `buildChatCacheKey('hints', accountId, version, currencyCode, '{"v":2}')`. The params string was
  `'{}'` in wave 1; it is bumped whenever the part's shape changes, and a cached value is read only
  if it passes the shape guard (`isAccountPart`), so an old-shape entry is never served.
- **Range user part** — `otherAccountsActive`, unchanged (`hints:user:{userId}:{accountId}:{from}:{to}:{excludeHash}`).
- **User2 part** (range-free) — `mirrorPairs`, `currentAccountHasTransactions`,
  `otherAccountsHaveTransactions`, keyed `hints:user2:{userId}:{accountId}:{excludeHash}`, shape
  guard `isUserFacts`. On an encrypted current account the cache is skipped and `mirrorPairs` is
  `[]`; the two activity facts read no names and are still computed.
- **H8 detector** — over the last 90 days, among the user's accounts that are not viewer, tier 0,
  not an archived trip and not excluded (the current account must be one of them): an expense and
  an income in different accounts, same currency, equal cents, at most `TRANSFER_PAIR_WINDOW_DAYS`
  (the `own-transfer-matcher` window, 3 calendar days by UTC day) apart. Debt, split-receivable and
  planned rows, shared-group share expenses (`source: 'group'`, owned by the group's budget mirror —
  ABA-660), debt repayments and transfer-linked incomes (`transfer-income-*`) never take part.
  Incomes are bucketed by `currency|cents` before pairing, so each expense meets only its candidates. A
  row with more than one edge is dropped (one-to-one only), only pairs with exactly one row in the
  current account are kept, a pair a live recorded `AccountTransfer` already covers (same two
  accounts, each side's currency and cents, within the window) is dropped; newest first, at most ten.
- **H9 detector** — over 120 days, per merchant key and currency, the last three charges: monthly
  gaps, amounts within 5 % of the latest, the latest at most 40 days old, not a recurring series
  (`isRecurring`/`recurringId`) and not an active tracked subscription of that name; at most ten.
- **H11 detector** — a live user-created leaf category (not system, no `systemKey`, no children),
  older than 182 days, with no expense, income or live split of a non-planned expense in 182 days,
  not pinned by an active budget allocation, an active tracked subscription or a merchant rule, while
  a same-type sibling was used in that window; list order, at most twenty. `lastUsedAt` is null when
  it was never used.

**The post-save queue (H3, H5).** There is no toast, so a hint decided at save time is queued in
`contextHintStore.postSave` (one item, not persisted) and drawn once by the landing screen the user
returns to — home or transactions, phone or desktop — never by the save form. Each save path calls
`snapshotHintsAnswer()` **before** its write and `queuePostSaveHints(saved, before)` after a
successful save (never awaited, never throws). H3 is checked first: the answer stamped for the saved
account says it had no transaction while another counted account has some, at least two accounts are
counted (the saved one among them), the transaction stores hold the saved account
(`transactionsReadyFor` in `transactionsReady.ts`, shared with H11: native — a hydrate cycle for it;
web — both stores' last pull for it) and hold no other row of it, and H3 was not queued for it this
session. Otherwise H5: an expense with a merchant whose category is one side of a
live H4 pair while the same merchant key is already in the other side (another live expense, never
the saved row, or the pair's own shared merchants); its subject is the H4 pair subject, so a ✕ on
H4 also covers H5 and a merge confirmed from H5 retires both. A landing screen **claims** the item only while focused, for the same account,
not silenced, not dismissed and drawable (for H5 all categories still live). A drawn item is consumed
(H3 is written to the ledger then — "once"); a claimed item never drawn is put back on blur, unmount
(the 1024 px phone/desktop swap) or a silencer arriving, unless a newer item was queued meanwhile. An
account switch clears the queue. While H3 shows, home's "For you" does not offer `all-accounts`.

**Screen orders (one hint per screen).** A screen with several slots asks each whether it would draw
and draws only the first in its order (`pickScreenSlot`): home `['homeTop', 'homeTotal']`,
transactions `['transactionsTop', 'savedViews', 'merchantFilter']`, wallet `['walletTop',
'walletCurrencies']`, Categories settings H4's list slot above H11's row slot. The expense detail has
its own arbiter, H7 > H15 > H8 > H13 > H9 (`EXPENSE_DETAIL_HINT_ORDER`).

**H15 (ABA-948).** A write hint for an expense saved on the wrong account. The server's user2 part
lists `otherAccountMerchants` (`findOtherAccountMerchants`): over the last 180 days, the merchant
key's best OTHER account holds >= 3 expenses, >= 70 % of them across the eligible accounts and >= 3x
the current account's count (so the one wrong row being looked at does not cancel it, while a
merchant the user really splits never fires); a tie between two other accounts is no answer.
Eligible = non-viewer, tier 0, not archived — both ends of a move must be writable; the all-accounts
exclusion list does not apply (it is a view preference). Debts, planned, split-receivable and
group-share rows are not counted. On the device `otherAccountFor` re-checks that the target is still
a writable account and prefers its local name. Post-save it is decided FIRST, before H3 (a second
account's first save is exactly when this mistake happens); on the detail it catches what no save
form saw (bank-push, imports, bots). The action is the normal move with its usual success/error
alert; on the detail `onRemoved` closes the screen. Subject = `{accountId}:{merchantKey}`.

**H15 in the bots.** A bot writes to the account picked with `/account`, and the choice persists, so
the same mistake happens there. `common/bot-account-move.ts` (`BotAccountMoveService`) runs the same
rule (`findOtherAccountMerchants`) on demand for the ONE saved row — keyed by its merchant, or by its
description when there is none (typed and chat expenses), at least three characters, matched
case-insensitively — and the Telegram, WhatsApp and Slack `AccountMoveHandler`s send one "🔀 Move"
button after `/expense`, a confirmed chat `create_expense` (only when the message did not name an
account) and a saved receipt. The offer is a Redis key `{prefix}:acct_move:{offerId}` for 24 h; the
press re-checks the presser (`not_owner` is ignored, as in groups and channels) and their role on the
SOURCE account (a bot has no `ViewerBlockGuard`/`TripArchivedGuard`), then calls
`ExpenseCrossAccountService.moveToAccount`. A 409 is "already in that account — delete this copy in
the app", a 404 is "no longer valid". No "it's right" button: ignoring the offer changes nothing.

**H8.** A write hint. The caption names the other account ("money moved to Savings, not
spending"). A detail screen offers the pair whose row is this one and still has the paired amount
and currency; the wallet offers the first non-dismissed pair whose current-account row the device
still holds unchanged. A pair that a transfer in `walletStore.transfers` already covers (same two
accounts, currency, cents, within three calendar days) is not offered — device defence on top of the
server's. The sheet's "Record as a transfer" runs `runMirrorTransfer` with the pair's values (from
the expense's account to the income's, rate 1, the expense's local day, not counted as income);
"Edit before saving" opens `/wallet/transfer` prefilled with both mirror ids (a phone detail route is
replaced, a desktop dialog closes first, the wallet pushes) and submitting the form runs the same
action with the edited values — but only while the form still moves the money from the expense's
account to the income's in the pair's currency (`mirrorPairForSubmit`). Any other from/to account,
a swapped direction or another currency makes it a plain `addTransfer` that deletes nothing, and the
"replaces" note disappears. The frequent-transfer chips are hidden in that form. Before running: the
user must still be able to write in the current account and in both accounts the device knows, and
both rows are re-read and must still be the paired rows (`rowStillMatchesPair`: live, in the pair
row's account, the paired cents and currency) — the current one from the store (from the server when
the store does not hold it), the other one from the server by its PK (`api.getExpense`/`getIncome`
with `X-Account-Id` pinned to its account). Anything else is `failed` before any write. Outcomes: `done` (dismissed, hints invalidated,
wallet reloaded, a detail screen closes), `partial` (the same, plus an alert naming the account whose
entry is still there), `failed` (an alert; nothing changed, the hint stays).

**H9.** A write hint. Drawn only once the tracked subscriptions are loaded for the current account
(`userSubscriptionStore.loadedAccountId`); a candidate whose merchant has an active tracked
subscription on the device is dropped even while the server's cached answer still carries it. The
expense detail offers the candidate of this expense's merchant and currency, and loads the tracked
list once per mount when one matches. The prefill passes the latest charge in ITS currency. No ledger
write on tap — the created subscription retires it.

**H10.** A read hint: two or more wallet currencies and no rate watch. Waits for the wallet answered
for the current account (native: the SQLite read for it; web: a successful pull for it —
`walletReadyFor`) and the watches loaded for this user (`exchangeRateWatchStore.loadedForUserId`,
reset on logout). Subject: the sorted currency codes. Not dismissed on tap — it retires once a watch
exists.

**H11.** A write hint, Categories settings only, under the first listed row that qualifies. Waits for
the transaction stores loaded for the current account (`transactionsReadyFor`: native a hydrate for
this account, web both stores' last pull for it) and drops any category the stores show used within
182 days (the server answer may lag by the TTL). The copy names the last-use month in the user's
language when it is within a year and not the current calendar month, otherwise the long sentence
(also when Intl cannot name the month). Confirming the merge dismisses it and asks the hints again.

**H12.** A read hint: two or more counted accounts and the scope is "this account". The action only
switches the screen's scope and dismisses the hint for this account; nothing is generated.

**H13.** A write hint: a receipt expense (OCR source, a `receiptUrl`, or an image the detail loaded)
with four or more live line items in a shared or trip account, not split-receivable, not a mirror row,
on an account with `encryptionTier` 0 (unknown tier or tier >= 1 = nothing). The split state is read
once per mount through `api.getSplit` only after every other condition holds: 200 = split exists,
the "no split" 404 = offer, anything else = nothing.

**H14.** A write hint. `useSavedFilterHint` keeps, per user and account, the last applied filter in
the `context-hints` MMKV instance (`lastFilter:{userId}:{accountId}`, cleared on sign-out). On focus
it reads the previous visit's filter; the hint shows when the filter was changed during THIS visit,
contains a search, category or merchant (a tab or period alone never counts), equals the previous
visit's (`viewMatches`), is not already a saved view, and the free saved-view limit is not reached.
The action opens the bar's inline save field; the user names and saves the view.

**"Counted accounts"** (H1, H2) are the set the all-accounts screen sums: visible, not archived, not
in the exclusion list, viewer accounts included. Demo (sample-data) accounts never count.

**H2 and "For you".** H2 is decided once per dashboard (`useHomeTotalHint`) and passed through
`HomeWidgetContext`. "For you" waits until H2 is decided (the hints answer settled, or fewer than two
counted accounts) and gets `suppressedFeatureIds: ['all-accounts']` while H2 shows, so home never
offers the same feature twice and never swaps a card under the user. Tapping H2's action counts as
completing it: the subject is dismissed, the feature marked visited, the screen opened.

**H4.** The merge itself is the existing `CategoryMergeSheet` confirm flow (it gained a `target`
prop). On a confirmed merge the subject is dismissed and the hints are invalidated and asked again.
In the Analytics breakdown a pair is offered only when both rows are on screen.

**H6.** Uses `suggestMerchantGroups` over the expense store for a merchant the user picked in the
filter. Its ✕ is the existing `merchantSuggestionStore` fingerprint dismissal, so a group dismissed
here is dismissed in Settings → Merchants and vice versa (device-wide, not reset on logout — the
existing behaviour of that store).

**H7.** Decided **on the device from the store**: after a save that changed the category of an
expense with a merchant, the caption shows when other expenses of the same normalized merchant are
still outside the new category; the edited row is excluded by `id`/`serverId`/`clientId`. The
caption follows the store live (it goes if the rest gets moved anyway). The action only then talks to
the server, in order: await this save's PATCH (`expenseStore.updateExpense` now returns
`Promise<boolean>`, `true` = accepted, never rejects); re-load merchant rules at 0 / 600 / 1500 ms
until the merchant's rule targets the new category (the server learns the rule fire-and-forget after
the PATCH); fetch the re-apply preview once; open `ReapplyMerchantRuleModal` only when the preview is
non-empty. A completed re-apply dismisses the merchant. H7 is silent on an encrypted account
(`encryptionTier >= 1`, looked up through the cached `getAccountEncryptionTier` at save time;
`shouldOfferMoveTheRest`): `merchant` is a tier-1 encrypted field, so the server learns its rule from
ciphertext and the action could never find it.

## Invariants

- **No numbers about the user's behaviour in hint copy.** Their own data (category names, merchant
  names) may be named; counts and shares may not — pinned by `contextHintsCopy.test.ts`.
- **A failed or unsettled load shows nothing, never a guess.** A server hint draws only from a
  response stamped with the CURRENT account; a device hint only from data loaded for it. A
  wrong-account answer is dropped and treated as failed, so a waiting "For you" stops waiting
  instead of hanging — showing A's category pair on B is the failure this prevents.
- **The user-part cache key carries the current account.** The answer excludes the current account,
  so a key without `accountId` served account A's answer on B for the TTL (H2 then said "This account
  only" wrongly).
- **Every hint opens an existing confirm flow, never writes directly** — the merge sheets and the
  re-apply modal. A hint is a shortcut, not an action.
- **Encrypted accounts get no server hints.** The server cannot read their names; the
  `encryptionTier` check runs before the cache read because enabling encryption does not bump the
  chat-cache version, so a cached plaintext result could otherwise be served afterwards.
- **H7 must never be decided from a server preview fetched concurrently with the save.** The first
  build did that: the preview raced the fire-and-forget PATCH and the rule upsert, so the hint stayed
  silent in the main flow and counted the edited expense as "other". Decide from the store; touch the
  server only on tap, after the PATCH settled and the rule moved.
- **H1 is structural**: permanent, no ✕, not silenced by first-week/anomaly/What's New — only the
  demo account hides it.
- **One feature is not offered twice on one home render** — "For you" is suppressed for
  `all-accounts` while H2 shows, and waits for H2's decision before it picks.
- **Hint ids and `contextHints.*` keys are permanent once shipped** — the persisted ledger keys
  embed the id.
- The ledger is device-local per signed-in user and reset on logout together with the session
  answers; another user must never see this session's hints.
- **H8's order is fixed and nothing may reorder it.** (1) The transfer is recorded and the server's
  answer AWAITED (`addTransferAwaited`); (2) the OTHER account's row is deleted on the server by its
  server PK with `X-Account-Id` pinned to that row's account; (3) only then the current account's
  row: an AWAITED server delete by its PK, and only after the server confirmed, the device copy is
  dropped (out of the store, soft-deleted in SQLite as `synced` — no second DELETE). A failure is
  `partial` with the row left in the store: the stores' own fire-and-forget delete is not used,
  because on web there is no SQLite to retry from and the row would return on the next pull after
  "done". Deleting first could lose money records with no transfer to show for them.
- **H8 re-validates both rows before anything is written.** The pairs come from a session answer
  whose user2 part the server caches for 600 s, so the other row may have been edited, moved or
  deleted since. It is fetched by server PK in its own account; missing, another account, other
  cents or another currency → `failed`, nothing changed. The current row is checked the same way
  against the store (the server when the store does not hold it).
- **H8's form only replaces the pair it stands for.** "Edit before saving" runs the mirror action
  only while from = the expense's account, to = the income's account and the from-currency = the
  pair's; otherwise it records a plain transfer and deletes nothing (a C→D transfer must never delete
  rows in A and B). `recordMirrorAsTransferDetailed` enforces the same rule on its values as a
  backstop.
- **H8 never pairs a shared-group share row** (`source: 'group'`): the group's budget mirror owns
  and re-syncs it, so the mirror action must not be able to delete it (H13 excludes it the same way,
  `isMirrorOwnedRow`).
- **A transfer the server did not accept writes nothing that can ever push a create.** While the
  request is in flight the row lives in memory only (a `pending` SQLite row could be created by a
  concurrent `syncPendingTransfers` flush and marked synced over the rollback); on failure only a
  deleted `pending` tombstone is written, which can push nothing but a DELETE.
- **Any failure to delete the other account's row — a 404 included — is `partial`, naming that
  account.** A 404 can mean the row moved to a third account. After the transfer exists nothing is
  rolled back and nothing is retried; the current row is left alone. `partial` also dismisses the
  pair, because a second tap would record a second transfer.
- **A pair covered by a recorded transfer is never offered again** — the server drops it from
  `mirrorPairs` and the device filters it against `walletStore.transfers`, so a `partial` or another
  device's transfer cannot be offered twice.
- **H3 and H5 decide from the hints answer snapshotted BEFORE the save.** An answer that arrived
  while the save was in flight may already reflect the user's own write (a pair created by this very
  expense) — the wave-1 H7 lesson. No snapshot for the saved account = nothing queued.
- **H3 needs the transaction stores ready for the saved account** (`transactionsReadyFor`). On web
  an account not pulled yet looks empty to the "another row of this account" check, and a stale user2
  answer would then call an old account's save its first.
- **The post-save queue never crosses accounts**, and an item claimed but never drawn is put back on
  blur, unmount or silence. Account switch clears it.
- **One hint per screen** via `pickScreenSlot` and the screen orders above; a new slot on a screen
  must join that screen's order (both phone and desktop calls).
- **Device filters stand in for server write-lag.** H9 (tracked subscriptions), H11 (recent use in
  the stores) and H8 (recorded transfers) drop what the device knows is stale; each waits until the
  data it filters with is loaded for the current account, or shows nothing.
- **H14 requires a change during this visit** — a filter the screen merely kept from the previous
  visit is not "applied again".
- **Cache keys**: account part `'{"v":2}'` (bump it on any shape change), range user part and user2
  part both carry `accountId` and the exclude hash. Encrypted accounts get no server hints (H4, H5,
  H8, H9, H11); H13 is silent on `encryptionTier >= 1`.
- **H15's action never writes the ledger.** Moving the row must not retire the hint — the next time
  that merchant lands on the wrong account it has to ask again; only ✕ ("it is right here") does.
- **No numbers about the user's behaviour** in any wave-2 copy either: H14 says "this filter", never
  how often; H11 names a month, never a count.

## Known gaps

- H1 counts encrypted accounts on the device (the client has no tier per account), so a user with
  one plain and one encrypted account sees the row leading to a view with one included account.
- A failed load is not retried for the session; a wrong-account answer releases its claim but the
  hook's effect does not re-run on its own.
- The user-part cache lags other-account writes by up to 600 s.
- H7's tap can open nothing (unpushed rows, offline, the rule not moved within ~2.1 s) — the caption
  hides with only a `console.warn`; the polling has no visible progress. Offline the tier lookup reads
  0, so on an encrypted account H7 can show and then do nothing (the save is not pushed anyway).
- The merchant actions host lives inside the conditional filter bar/facet rail, so it unmounts when
  the dropdown closes or the window crosses 1440; `getMerchantCounts` is recomputed on every expense
  change.
- A failed re-apply (`useMerchantRuleReapply.handleConfirmReapply` now resolves `false`, never
  rejects, and always resets `saving` and closes the sheet) shows only a `console.warn`, no alert.
  H6's ledger check reads `merchantVariants:<fp>`, which nothing writes.
- No component tests for H1/H2/H4 gating; the
  `useContextHints` hook itself is untested (the loader is).
- A hints refetch after a confirmed merge can overlap the merge's own hydrate (one extra request).
- H8 `partial` has no retry: the user sees the transfer plus one stale entry and must delete it by
  hand in the named account (the spec's "a failure leaves both rows untouched" covers only the
  transfer failing). Coverage is matched by accounts/amount/date, so one recorded transfer also hides
  a genuine second identical move within three days. A tombstone DELETE racing a slow committing
  create can, very rarely, leave the transfer and the rows; a failed create that did commit with
  `countAsIncome` shows the transfer income until the tombstone flushes. Web has no tombstone (no
  SQLite).
- H10 names only the first two wallet currencies (`walletSummary` order), and returns if every watch
  is deleted; inactive watches count as watches. A failed mount-time watch load is not retried.
- H12 counts encrypted (tier >= 2) accounts on the device, like H1, so it can offer an all-accounts
  report that includes only one account.
- H3 is missed when the very first save on a new account happens before the hints answer loaded
  (safe direction).
- The user2 part ignores another account's role or tier change for up to 600 s.
- H9: the tracked-subscriptions read is not gated on viewer/demo/dismissed, and a failed load is not
  retried on that mount. H13 recognises "no split" by the server's 404 message text
  (`No split exists for this expense`, no error code) and keys items by the route id, so a deep link
  using another id form hides it.
- H11's caption sits inside the measured drag row on web (dropping onto it reparents; dragging from
  it drags the row). H14 can fire after typing and clearing a kept filter.
- No hook-level tests for `usePostSaveHint`'s claim/release ordering; no visual check of the wave-2
  placements (wallet, reports, H9/H13 captions in the desktop dialog, `MirrorTransferSheet`) yet.

## History

[ABA-927](https://github.com/micode-ai/ai-budget-assistant/issues/967) — wave 1: the mechanism
(primitive, slots, ledger, silence and readiness rules, `GET /insights/hints` with the H4 detector)
plus H1, H2, H4, H6, H7. Review found H7 silent in the main flow because it was decided from a
preview racing the save; it is now decided locally. The final branch review added `accountId` and an
exclude hash to the user-part cache key, aligned the tier rule with all-accounts, normalised a
repeated `exclude` param, silenced H7 on encrypted accounts, dropped demo accounts from the counted
set, keyed the session claim on the range, stopped QuickInsights' list from silencing H4, and made
the re-apply confirm reset its saving state on failure. Step 6 of the discoverability work after
ABA-920..924.

[ABA-928](https://github.com/micode-ai/ai-budget-assistant/issues/968) — wave 2: H3, H5, H8–H14, the
post-save queue and screen orders, and three server detectors (mirror pairs, recurring charges,
unused categories) with the `user2` part and the `'{"v":2}'` account key. Review moved H3/H5 to an
answer snapshotted before the save, made a never-drawn post-save item return to the queue, kept H8's
in-flight transfer out of SQLite (a concurrent queue flush could create a transfer the user was told
failed), treated a 404 on the other account's delete as `partial`, made the server and the device
skip pairs a recorded transfer covers, and gated H11 on the transaction stores loaded for the
current account. The final whole-branch review made H8's "Edit before saving" replace the pair only while
the form still moves its money between its accounts in its currency (else a plain transfer, chips
hidden), re-read both rows before any write, awaited the current row's server delete before dropping
the device copy, kept shared-group share rows out of the pairs and bucketed the pairing by
`currency|cents`; H3 now waits for the transaction stores to hold the saved account.

[ABA-948](https://github.com/micode-ai/ai-budget-assistant/issues/988) — H15: an expense of a merchant
booked almost only on another writable account offers a move, after the save and on the detail. The
user2 cache guard now requires `otherAccountMerchants`, so entries cached before it are recomputed.
