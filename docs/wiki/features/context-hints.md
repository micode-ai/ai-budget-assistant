# Context hints

*Hub: [mobile-app](../mobile-app.md) · related: [feature-catalog](feature-catalog.md) ("For you"),
[first-week-card](first-week-card.md), [home-screen](home-screen.md), [merchants](merchants.md),
[merchant-category-rules](merchant-category-rules.md), [category-merge](category-merge.md)*

## What this is

A small, dismissible one-line suggestion drawn **inside an existing screen** when the data on that
screen makes a feature directly useful, and opening that feature with the specific thing already
filled in. Step 6 of the feature-discoverability work (after the catalog, "For you", the Plan tab and
the first-week card): those are places to go; a hint is about the thing in front of the user. Phone
and desktop web (≥1024) ship together. Design: `docs/superpowers/specs/2026-12-05-context-hints-design.md`.

Wave 1 (built) is the mechanism plus five hints:

| # | Hint | Decided | Where | Opens |
|---|---|---|---|---|
| H1 | "All accounts together" row | device | first row of the `AccountSwitcher` menu (phone hero, desktop top bar), from two counted accounts; permanent, no ✕ | `/all-accounts` |
| H2 | "This account only." | server (`otherAccountsActive`) | caption under `IncomeExpensesCard` (phone widget, desktop focus column) | `/all-accounts` |
| H4 | Similar categories → merge | server (`similarCategories`) | above the list in Categories settings; under the later row of the pair in the Analytics category breakdown (phone `CategoryBreakdown`, desktop `BreakdownCard`/`BreakdownGrid`) | `CategoryMergeSheet` with source **and** target preselected |
| H6 | Merchant variants | device | under the merchant filter (phone `ExpenseFilterBar`, desktop `FacetRail`) | `MergeMerchantsModal` prefilled |
| H7 | Move the rest | device | on the expense detail after a save that changed the category | `ReapplyMerchantRuleModal` for that merchant |

Wave 2 (H3, H5, H8–H14: second-account first transaction, merge-at-save, mirror pair → transfer,
recurring → subscription, currencies → rate alert, unused category, report scope, receipt → split,
repeated filter → saved view) is specified but **not built**.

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
