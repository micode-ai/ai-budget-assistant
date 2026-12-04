# Plan tab

*Hub: [mobile-app](../mobile-app.md) · related: [budgets](budgets.md), [feature-catalog](feature-catalog.md),
[home-screen](home-screen.md), [subscription-manager](subscription-manager.md),
[desktop-dashboard](desktop-dashboard.md)*

## What this is

The app's third tab. It used to be "Budget" and opened the budgets list; it is now **Plan** — one
screen of short sections, each with a "+" and a "See all": Budgets, Goals, Debts & instalments,
Subscriptions, Wishlist, Close the month, and a Tools row for the rest of the registry's `plan`
group. The old budgets screen is unchanged and now opens as **All budgets** (Plan → Budgets → See
all). The Subscriptions row left Settings: subscriptions are reached from Plan (also from the
feature catalog and the quick action). Phone and desktop web (≥1024) ship together; no server
change. Design: `docs/superpowers/specs/2026-12-04-plan-tab-design.md`.

## Entry points

- `apps/mobile/app/(tabs)/plan.tsx` — the tab route; `app/(tabs)/_layout.tsx` registers it as the
  third tab ("Plan", `nav.plan`)
- `apps/mobile/app/budgets/index.tsx` — **All budgets**, the old budgets screen, a stack route;
  `apps/mobile/app/(tabs)/budgets.tsx` is a hidden redirect kept for old links
- `apps/mobile/src/features/plan/planSections.ts` — `PLAN_SECTION_OF`, `PLAN_SECTION_ACTIONS`,
  `buildPlan`, `sectionState`, `storeOutcome`
- `apps/mobile/src/features/plan/planRoutes.ts` — `PLAN_ROUTE`, `ALL_BUDGETS_ROUTE`,
  `WISHLIST_ADD_ROUTE`
- `apps/mobile/src/features/plan/planLoader.ts`, `planRunner.ts`, `usePlanData.ts` — which stores
  to load for the current account and the sequential, once-per-session runner
- `apps/mobile/src/features/plan/planSummaries.ts` — the pure one-line summaries per section
- `apps/mobile/src/features/plan/usePlanScreenData.ts` — the one screen-data hook
- `apps/mobile/src/components/plan/PlanView.tsx` / `PlanView.web.tsx` → `PlanMobile.tsx` /
  `desktop/PlanDesktop.tsx`; `PlanSection.tsx`, `PlanSectionCard.tsx`, `sections/*Summary.tsx`
- Tests: `apps/mobile/src/features/plan/__tests__/`, `apps/mobile/src/components/plan/__tests__/`
- User docs: `user_docs/<lang>/05-budgets.md` (the Plan part), `29-subscription-manager.md`

## Key concepts

**Sections come from the registry.** The section list is the `plan` group of `FEATURE_REGISTRY`
(see [feature-catalog](feature-catalog.md)), filtered by the same visibility conditions as the
catalog. An explicit map, `PLAN_SECTION_OF`, says which entry feeds which section — `installments`
feeds Debts & instalments — and every `plan` entry not in the map becomes a tool in the Tools row.
A new `plan` feature therefore appears on Plan with no change here.

**A section is one of four states:** loading (skeleton), error (retry), empty (an invitation
to add the first one), rows (a summary line or a few rows). `sectionState` decides; a failed
refetch keeps the rows already drawn.

**"+" and "See all" are data** (`PLAN_SECTION_ACTIONS`): each section names its create route and its
list route. Close the month has no "+".

**Desktop is a two-column board** reusing the dashboard rail's card style, with budgets and goals
in separate columns and Tools at full width; the phone is a single column.

## Invariants

**Sections come from the registry `plan` group through the explicit `PLAN_SECTION_OF` map**
(installments → debts). Never derive a section from a route string or a title, and never hard-code
the list in a view.

**Seeing a section never marks a feature visited.** Only opening a feature's own screen does (the
visit ledger in [feature-catalog](feature-catalog.md)); a Plan that marked everything it draws would
turn every catalog status into "You use this" on first launch. Debts and instalments share `/debts`,
so the registry's `visitRoutes` keep instalments from being marked by a debts visit.

**Data loads once per account per session, plus pull-to-refresh, sequentially, never on focus.**
Sequential because the web build is behind a proxy rate limit — a burst of parallel loads reads as
`TypeError: Failed to fetch` (see [web-data-loading](web-data-loading.md)); never on focus because the
tab is re-focused constantly. The runner's attempted set is per account (A → B → A reloads), a hung
load times out instead of blocking the chain, and a refresh must not be followed straight away by a
mount run (a forced refresh superseded by a later run loses its intent). A debts load on web waits
for the transaction pull — debts are derived from it.

**Skeleton until the store has answered for the CURRENT account; a failed or timed-out load shows a
retry, never an empty section.** A failed load and a successful empty load must not look alike
(same rule as web data loading): an empty section invites the user to add something, and saying
"set your first budget" over a failed load is a false statement. Errors are tracked per account
so one account's failure is not shown on another.

**A viewer, or a user on an archived trip, gets no "+"** (`accountStore.canEdit()`), as everywhere.

**`usePlanScreenData` is called ONCE, above the width split** — in `PlanView` and `PlanView.web`,
passed down as one prop, never inside `PlanMobile` / `PlanDesktop`. A resize across 1024 swaps the
child; a hook mounted there would reload the stores and reset scroll state (the same rule as the
desktop chat screen).

**`/budgets` is All budgets, and `(tabs)/budgets` is a hidden redirect** to the Plan tab. A link
that means "the budgets list" uses `ALL_BUDGETS_ROUTE`; a link that means "the tab" uses
`PLAN_ROUTE`. Do not point new links at `(tabs)/budgets`.

**No counters about user behaviour.** Summaries describe the user's own money (a next payment, a
renewal date, an amount owed) — never "opened 5 times" or "3 of 7 tried". Same product decision as
the catalog.

**Due dates are read as a day, not an instant.** `debtDueDay` treats an instant exactly at UTC
midnight as the server's date-only value and anything else as the device's local day (local
SQLite rows hold the picker's local instant). Overdue unpaid debts and instalment plans with a past
due date stay in the "next payment" summary, flagged overdue; renewals stay ≥ today (a past renewal
date is stale data).

## Known gaps

- On desktop, "+" navigates to the create page; it does not open a dialog.
- The Debts "+" creates a lent debt only (the route the debts screen's add sheet uses); a borrowed
  debt or an instalment plan is created from the debts screen.
- `debtDueDate` is sent with `toISOString()`, and the server's date-only column truncates the UTC
  date, so a local-midnight pick east of UTC is stored a day early; `debtStore.computeStatus` and
  the debt list's due-date text read the local day. Outside this tab's scope.
- All budgets shows "No budget set" after a failed budgets load — the destination screen is
  unchanged and does not tell a failure from an empty list.
- A cold load of All budgets (a direct URL on web) has no back arrow, like every stack route.
- A viewer sees the empty-section invitation without a "+" (accepted ruling: neutral copy for a
  rare state would add strings in every locale).
- The debts bottom navigation goes to Plan, not All budgets: it mirrors the tab bar. A deliberate
  deviation from the spec's list of links; the cost is one extra tap to All budgets from debts.
- A timed-out debts loader may still run late, outside the runner (SQLite contention only), and on
  native a one-frame stale "failed" state is possible inside the skip window.
- `docs/contracts/desktop-web-design-language.md` has no Plan board section; the board reuses the
  card style of `DashboardRail`.
- A hidden `(tabs)/budgets` redirect strands nobody today: nothing produces the explicit
  `/(tabs)/budgets` href, so an old link would open All budgets without the tab bar.

## History

- ABA-923 — "Budget" became "Plan". The feature catalog (ABA-921) had named a budgets-only tab as
  the next discoverability step: goals, debts, subscriptions and the wishlist lived in Settings
  and the catalog. Reviews caught web loads that ran before the data they depend on (debts before
  the transaction pull), an attempted-set that never cleared across an account round trip, and a
  due date read in the wrong time zone — hence the loading and due-day invariants.
