# First-week card: the basics, checked off as the new user does them

Status: approved 2026-12-05 (desktop merge: user's option 1) · step 5 of the feature-discoverability work (after ABA-920 settings
grouping, ABA-921 feature catalog, ABA-922 "For you", ABA-923 Plan tab)

## Why

A new user who gets past the get-started screen lands on an ordinary dashboard and has to guess what
the app can do. The get-started screen ends with the first transaction; "For you" deliberately skips
the basics and waits for behaviour to react to; the catalog waits for the user to look. Nothing
shows a newcomer, in their first days, the handful of things that make the app worth keeping. The
card closes that gap with a short checklist on home that ticks itself as the user really does each
thing.

## Goals

- A brand-new user sees, on home, the basics they have not done yet, and opens each with one tap.
- A step ticks itself only when the user really did it (data exists), never because they looked.
- The card goes away on its own: all done, the first week over, or dismissed.
- Phone and desktop web (≥1024) ship together (repo rule).

## Non-goals

- Changing the get-started screen, "For you", the catalog or any destination screen.
- Showing the card to users who registered before the window (no retroactive campaign).
- Server changes, push notifications, e-mails, rewards or achievements.

## Anti-goals

- Numbers about the user's own behaviour — no "2 of 5", no progress percentage, no counts in copy
  (standing rule). Ticks and words only.
- A step drawn as "not done" before the data that decides it has loaded for the current account (the
  web readiness rule): a user with a budget must never be told "Set a budget".
- A card that feels like homework: no nagging, no reappearing after it is dismissed.
- Telemetry or anything internal visible to the user.

## Approaches considered

- **A. A fixed slot outside the widget order — chosen (builder's call, the user asked for the spec
  directly).** Rendered by the dashboard above the widget list on phone and at the top of the rail on
  desktop; the card's own ✕ is the only hide. A temporary card has no business in the permanent
  widget settings.
- B. A new `WidgetKey` like "For you" — reorderable and hideable for free, but it would leave a
  "First week" toggle in every user's widget settings forever (and three registrations per the
  `WidgetKey` rule). Rejected.
- C. Reuse the "For you" card with first-week rules — one card, one slot, but "For you" shows exactly
  one suggestion and the user chose a checklist that shows all the basics at once. Rejected.

## Design

### The card

```
┌ Your first week ────────────────── ✕ ┐
│ ✓ Add your first expense             │
│ ○ Scan a receipt                 →   │
│ ○ Record an income               →   │
│ ○ Set your wallet balance        →   │
│ ○ Set a budget                   →   │
│ ○ Set a savings goal             →   │
└──────────────────────────────────────┘
```

- **Steps, in this order** (user-confirmed): add an expense, scan a receipt, record an income, set
  the wallet balance, set a budget, set a goal. Each maps to an existing feature-catalog entry and
  its usage probe: `add-expense`/`expenses`, `scan-receipt`/`receiptExpenses`, `add-income`/`incomes`,
  `wallet`/`walletBalances`, `budgets`/`budgets`, `goals`/`goals`. The mapping is an explicit list,
  not inferred. The wallet step comes from the desktop setup checklist this card replaces (see
  Where): without a balance Safe to Spend reads zero. The wallet step does NOT use the catalog's
  `walletBalances` probe (final review I2): the server auto-creates zero-amount balance rows after
  any transaction, so it is done only on a live balance of the current account with a non-zero
  `initialAmount`, or a non-zero true-up total (`firstWeekWalletDone`).
- **Not in the list** (user-confirmed): voice entry and bank import (the get-started screen already
  offers them) and the chat bots (no "connected" signal exists).
- **A done step** shows a tick and its line stays (struck through or muted — visual call), and is not
  tappable. **An open step** is a row that opens the feature the way the catalog opens it
  (`featureHref`), which also marks the feature visited through the existing ledger.
- A step hidden in the catalog for this context (e.g. a feature flag) is left out of the card.
- **All done:** the card shows one line, "You're all set" (wording in i18n), once, then never again.

### Who sees it, and when

- Users whose account was **created less than 7 days ago** (`registeredAt`, the client-only field
  filled solely from `/users/me`'s `createdAt` — the user object's own `createdAt` is built on the
  device at sign-in and must not be read; final review C1. The 7 days are counted on the device
  clock). Users created earlier never see it (user-confirmed).
- **Not** on the sample-data (demo) account (`isDemoAccountId`): its seeded rows would tick steps.
- **Not** for a viewer or an archived trip (`accountStore.canEdit()` false): every step is a write.
- Gone forever after: all steps done (after the one "all set" showing), the 7 days ending, or ✕.
- State is device-local per signed-in user (MMKV), reset on logout like the "For you" store:
  dismissed, all-set shown, and the steps already seen done.
- **A step, once seen done, stays done** for that user — on any account, after an account switch, and
  if the data is later deleted. The card is about learning that the feature exists, not about the
  current account's content.

### Where

- **Phone:** top of home, above the widget list (user-confirmed).
- **Desktop (≥1024):** top of the dashboard rail. **The card replaces the existing desktop setup
  checklist** (`SetupChecklist`, `features/onboarding/resolveSetupSteps.ts`,
  `firstRunStore.checklistDismissed`) everywhere it is drawn, the first-run rail included — one
  checklist on both platforms (user's decision). The old checklist's code and its dismissed flag go.
  Accepted cost (user's decision): an established desktop user with no wallet balance no longer gets
  that nudge once their first week is over.
- **"For you" stays silent while the card is visible** (one discovery card at a time). It resumes the
  day after the card is gone. Not in a What's New spotlight session either, as for "For you".

### Readiness

A step is decided only from data loaded for the CURRENT account: the transaction probes after the
transactions hydrated for it (and on web after a pull stamped for it — `pullStampForAccount`), the
budgets probe after the budget store answered for it, the wallet probe after the wallet answered
for it (on web `walletStore.lastPullAt`, as the old checklist required; on native
`walletStore.localLoadedAccountId`, stamped after its SQLite read), the goals probe after the goal store answered
for it (`loadedAccountId`). Until then an open step is drawn neither done nor not-done (a skeleton
row, or the whole card waits — builder's call), and a failed load never reads as "not done". The
card may load the goal store itself, once per account per session, if nothing on home has; budgets
and transactions are already loaded by home.

### Copy

Card title, the six step labels, the "all set" line and the dismiss label in all 11 locales; no
digits in any value (pinned by a test, as for `plan.*`).

## Settled after the builder check (designer's calls)

- **Registration date.** `/users/me` returns `createdAt`, stored on the client as `registeredAt`;
  the sign-ins that already fetch the profile merge it, and a saved-session cold start, a credential
  restore and email verification refresh it in the background. If the client has no `registeredAt`
  (offline since sign-in, an old persisted user object, any parse failure) the card is **not**
  shown — fail safe. Users who
  registered shortly before release get what is left of their 7 days — accepted.
- **What counts as done.** The same answer the catalog's "used" status gives, except the wallet step
  (see Steps): the probe sees data on
  the current account, whoever created it (an import, a bot photo, a member of a shared account).
  The card teaches that a feature exists; a newcomer who sees a shared account's budget has seen
  budgets. A receipt photo sent through a bot counts as a scanned receipt.
- **When a tick is written.** Only while the card would be shown (inside the window, `canEdit` true,
  not dismissed) and only from a probe that is settled for the current account (Readiness). Nothing
  accumulates in the background on a viewer account; the window just keeps running.
- **"All done" is judged on the steps visible in this context.** If no step is visible, no card. The
  "all set" line renders on the first home render after the last tick (the same session if the user
  returns to home); "shown" means rendered once — the next home mount after it no longer shows the
  card. A dismissal before then also counts.
- **What a step opens: the create screen, so the step can be done in one tap:** expense
  `/expense/new`, receipt `/expense/receipt`, income `/income/new`, wallet balance `/wallet/set-balance`, budget `/budget/new`, goal
  `/goals/new`. On desktop, where the dashboard opens one of these as a dialog (its route-to-dialog
  table), the card uses the same dialog; otherwise it navigates. Opening still marks the feature
  visited, as `openForYou` does (registry `visitRoutes` may not cover create routes).
- **"For you" resumes** the day after the card is gone, by the device clock: the day of the ✕, of the
  "all set" showing, or the day the 7 days ran out. While the card is visible (including its "all
  set" showing) "For you" makes no pick and persists nothing.
- **Desktop first-run state:** the card is drawn in the first-run rail too (where the old checklist
  was), every step open; after the first transaction it stays in the ordinary rail with that step
  ticked.

## Left to the builder

- Visual details within the shared primitives and typography rules; desktop card style per
  `docs/contracts/desktop-web-design-language.md` (the rail's card style).
- Whether an undecided step is a skeleton row or the whole card waits.
- What a step opens on desktop where the dashboard already opens the same feature in a dialog
  (follow the dashboard's route-to-dialog table if it covers it, else navigate).
- Store and hook names; file layout under `src/features/` and `src/components/home/`.

## Docs

Wiki: a section on `docs/wiki/features/feature-catalog.md` (or its own page) plus `home-screen.md`;
user docs: a short part in the dashboard help section, 11 locales.
