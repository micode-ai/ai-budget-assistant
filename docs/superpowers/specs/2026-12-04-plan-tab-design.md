# Plan tab: the Budget tab becomes one place for future money

Status: approved 2026-12-04 · 2026-12-04 · step 4 of the feature-discoverability work (after ABA-920 settings
grouping, ABA-921 feature catalog, ABA-922 "For you")

## Why

Users do not find features the app already has. Everything about future money — budgets, goals,
debts and instalments, subscriptions, wishlist, month close-out, the planning tools — is scattered:
budgets have a tab, goals and debts are home widgets, subscriptions are a Settings row, wishlist and
close-out are reachable only from the catalog, the tools from Analytics or the catalog. The Budget
tab already says "planning" in the tab bar but shows only budgets. Turning it into **Plan** gives all
of them one obvious home that both audiences see without looking: the new user in their first week
(what exists) and the established user who never opened half the app.

## Goals

- The third tab is **Plan**: one screen of short sections, each with "+" and "See all", so every
  planning feature is visible at once (user's choice: equal short sections, not budgets-first).
- The budgets list keeps working exactly as today, one tap further ("All budgets").
- Phone and desktop web (≥1024) ship together (repo rule).
- Subscriptions leave Settings: Plan is their home (user's decision — "there are no used-to users").

## Non-goals

- Changing any destination screen (budgets, goals, debts, subscriptions, wishlist, close-out, tools).
- Removing or changing home widgets — goals and debts stay on home too (dashboard density is a
  feature).
- Moving Wallet, Shopping list or Purchase requests out of Settings (they are not planning; their
  home is a later step).
- The Insights reorganisation, Life-costs hub, first-week card — later steps.
- Any server change.

## Anti-goals

- Numbers about the user's own behaviour ("3 goals set", "opened 5 times") — forbidden as in the
  catalog. The user's money (budget spent/limit, goal progress, debt totals, renewal amounts) is
  content, not a counter, and is shown.
- A section that draws not-yet-loaded data as fact (the web readiness rule: a dash or skeleton, never
  "0" or "nothing yet" before the load answered).
- A planning feature becoming harder to reach than today for anyone (viewers, shared/trip accounts,
  web).
- A second list of planning features that drifts from the catalog.

## Approaches considered

- **A. A new Plan screen of compact section components, driven by the registry — chosen.** Each
  section is a small summary (header, "+", "See all →", one to three rows from already-loaded stores).
  Which sections exist and their order come from `FEATURE_REGISTRY` entries of group `plan`, so a new
  planning feature reaches the catalog and Plan with one entry. Today's budgets screen moves unchanged
  to its own route.
- B. Reuse the home widgets as Plan sections — cheap, but they are large home cards, not short
  summaries with "+" / "See all"; the screen would be long, and one card serving two places drags
  every change into both. Rejected.

## Design

### Sections (top to bottom)

| Section | Rows shown | "+" opens | "See all →" opens |
|---|---|---|---|
| Budgets | the 3 budgets closest to their limit (spent / limit, progress bar) | new budget | All budgets (today's screen) |
| Goals | up to 3 active goals with progress | new goal | goals list |
| Debts & instalments | totals "you owe / owed to you" and the nearest due payment (debt or instalment) | new debt | debts screen |
| Subscriptions | the next renewals (name, date, amount) | new subscription | subscriptions list |
| Wishlist | a couple of items | new item | wishlist |
| Close the month | one line; emphasised in the last days of the financial month | — | close-out |
| Tools | a row of links: scenario simulator, spending calendar, safe to spend, utilities | — | — |

- Section order and membership come from the registry's `plan` group; Plan adds only presentation:
  an explicit map from registry id to section (`installments` folds into Debts & instalments). A
  `plan` entry not mapped to a section appears in Tools as a link.
- The catalog's visibility conditions apply unchanged (`when`, tier, flags, account type, role): a
  feature hidden in the catalog is hidden in Plan.
- **Empty section** collapses to one inviting line with its "+" ("Set your first goal +"), never
  hidden — the new user sees that it exists.
- **Viewer / archived trip** (`canEdit` false): no "+" anywhere; rows and "See all" still open.
- Amounts are in the user's display currency the way the destination screen shows them.

### Navigation

- The tab is renamed **Plan** (`nav.*` in 11 locales), on phone and in the desktop top bar.
- Today's budgets screen (`BudgetsView`: phone and desktop) moves to its own stack route "All
  budgets", with a header (title + back) per the repo rule.
- Every existing link to the budgets tab keeps landing where the user expects: links that mean "the
  budgets list" (home Monthly Budget card, desktop Attention panel, debts bottom nav, close-out's
  retrospective link, budget threshold pushes) go to All budgets; links that mean "the tab" go to
  Plan. The registry entry `budgets` points at All budgets.
- Settings: the Subscriptions row is removed from phone hub rows and the desktop settings registry,
  and `/subscriptions` leaves `ENTRY_POINT_ONLY_ROUTES` (Plan is now its entry point; the catalog and
  the quick action remain).

### Desktop (≥1024)

A two-column board of the same sections, in the desktop design language
(`docs/contracts/desktop-web-design-language.md`); "All budgets" is today's `BudgetsDesktop`.

### Readiness

Each section shows a skeleton until its store has answered for the current account (web: the
dashboard readiness rules in `docs/wiki/features/desktop-dashboard.md` and
`docs/wiki/features/web-data-loading.md`); only then "empty" or rows.

### Copy and docs

Section titles, empty-state invitations, "See all", "All budgets" in all 11 locales; word-only, no
counters. Help: the budgets section of user docs gains a short "Plan tab" part and screens that say
"Budget tab" are updated in 11 locales; the catalog's budgets tile describes the new place.

## Settled after the builder check (designer's calls)

- **Wishlist "+"** opens the wishlist screen with its add form already open, through a small
  additive route param (e.g. `?add=1`) read by both wishlist layouts. That is the only destination
  change allowed; without the param the screen behaves exactly as today.
- **Plan gets no catalog entry of its own.** It is a tab, always in the tab bar; the catalog keeps
  its per-feature tiles (`budgets` now opens All budgets). Seeing a feature's section on Plan does
  NOT mark it visited — only opening the feature does (a row, "+" or "See all"), so the catalog
  statuses and "For you" keep their meaning.
- **`installments` belongs to the Debts & instalments section**, never a Tools link. The section's
  "+" opens a new debt; its rows may show the nearest instalment payment. The mapping from registry
  entry to section is explicit, not inferred.
- **Data loading.** Plan loads the sections' stores itself (goals, tracked subscriptions, wishlist,
  instalments, debts, budgets) — at most once per account per session plus pull-to-refresh, never on
  every focus, and sequentially rather than as a burst (the web proxy rate limit,
  `docs/ops/api-rate-limit.md`). `goalStore` and `userSubscriptionStore` gain a "loaded for account"
  flag like `debtStore`/`installmentStore`/`wishlistStore`, so a section can tell "not loaded" from
  "empty" (readiness rule). A failed load shows the section's skeleton/retry, never "empty".
- **Routes and history.** The tab file becomes `(tabs)/plan`; today's screen moves to a stack route
  for All budgets. The visit ledger is keyed by feature id, so past `budgets` visits keep counting;
  the `budgets` entry's `visitRoutes` lists the All budgets route plus the old `(tabs)/budgets` for
  any persisted link. A visit to Plan is not a visit to `budgets`. Telemetry screen names change at
  the rename — accepted.

## Left to the builder

- Route names and the redirect mechanism for old `/(tabs)/budgets` links (deep links, persisted
  pushes).
- Whether the summary components live under `src/components/plan/` with a `.web.tsx` board.
- Tab icon (keep or replace), visual details, following shared primitives and typography rules.
- Which store selectors feed each summary, and how many wishlist rows.
