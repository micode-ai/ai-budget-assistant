# First-Week Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A six-step checklist on home for users in their first 7 days, ticking itself from real data, on phone and desktop — replacing the desktop setup checklist.

**Architecture:** A pure model in `src/features/firstWeek/` (step table, window rule, card state) over an MMKV store of per-user progress; one hook (`useFirstWeekCard`) called once per dashboard feeds a card rendered from the existing `SetupChecklist` layout (card / band). "For you" is gated off while the card is visible and until the day after it ends. The old desktop `resolveSetupSteps` checklist and its dismissed flag are removed.

**Tech Stack:** Expo 54 / React Native / expo-router, Zustand + MMKV, i18next (11 locales), jest (pure tests only — nothing renders components in CI).

**Spec:** `docs/superpowers/specs/2026-12-05-first-week-card-design.md`

## Global Constraints

- No numbers about the user's own behaviour: no "2 of 6", no percentage, no digits in any `firstWeek.*` copy value (test).
- Never draw a step as not-done before its data answered for the CURRENT account; a failed load never reads as "not done".
- Shown only when: `user.createdAt` present and less than 7 days ago (device clock), `accountStore.canEdit()` true, not dismissed, not all-set-already-shown. Missing/unparseable `createdAt` → not shown.
- A step seen done stays done for that user (any account, after deletion). Ticks are written only while the card would be shown and only from a settled probe.
- State is device-local MMKV, reset on logout (like `forYouStore`).
- "For you" makes no pick and persists nothing while the card is visible (including its "all set" showing), and until the day after the card ended (✕ day, all-set day, or window-end day).
- Steps open their create screen: `/expense/new`, `/expense/receipt`, `/income/new`, `/wallet/set-balance`, `/budget/new`, `/goals/new`; on desktop through `resolveDialogAction` (`features/dashboard/dashboardDialogs.ts`); opening marks the feature visited (as `openForYou`).
- Strings in all 11 locales (en de es fr pl ru ua be nl pt br); typography via `theme.textStyles.*`, sizes from `FONT_SIZE_STEPS`; no hardcoded white ink; shared primitives; nothing under `src/` imports `app/`.
- Phone and desktop (≥1024) ship together; platform split is component-level.

## Review Focus

- Web, transaction or wallet pull failed / not yet answered: the matching steps stay undecided, never "open" — test in Task 1 (`resolveFirstWeekCard`).
- Account switch while home is open: a probe settled for the previous account must not tick or untick anything for the new one — test in Task 2 (`firstWeekProbesSettled`).
- A user restored from an old persisted profile without `createdAt`: card hidden, and the next `getProfile` fills it in — test in Task 1.
- "All set" seen once: the next home mount shows nothing, also after an app restart — test in Task 1 (store + state).
- "For you" on the day the card was dismissed vs. the next day — test in Task 2 (`forYouAllowedByFirstWeek`).

---

### Task 1: The first-week model, store and registration date

**Files:**
- Create: `apps/mobile/src/features/firstWeek/firstWeekSteps.ts`, `apps/mobile/src/features/firstWeek/firstWeekCard.ts`, `apps/mobile/src/stores/firstWeekStore.ts`
- Modify: `apps/mobile/src/stores/authSessionActions.ts` (every `api.getProfile()` merge also copies `createdAt`; logout calls `useFirstWeekStore.getState().reset()`), `packages/shared-types` only if the profile response type lacks `createdAt`
- Test: `apps/mobile/src/features/firstWeek/__tests__/firstWeekCard.test.ts`, `apps/mobile/src/stores/__tests__/firstWeekStore.test.ts`

**Interfaces:**
- Produces in `firstWeekSteps.ts`: `type FirstWeekStepId = 'expense' | 'receipt' | 'income' | 'wallet' | 'budget' | 'goal'`; `FIRST_WEEK_STEPS: readonly { id: FirstWeekStepId; featureId: string; probe: UsageProbe; route: string; labelKey: string }[]` in that order — `expense`/`add-expense`/`expenses`/`/expense/new`, `receipt`/`scan-receipt`/`receiptExpenses`/`/expense/receipt`, `income`/`add-income`/`incomes`/`/income/new`, `wallet`/`wallet`/`walletBalances`/`/wallet/set-balance`, `budget`/`budgets`/`budgets`/`/budget/new`, `goal`/`goals`/`goals`/`/goals/new`; `labelKey` = `firstWeek.steps.<id>`. `FIRST_WEEK_DAYS = 7`.
- Produces in `firstWeekCard.ts`:
  - `inFirstWeek(createdAt: string | Date | null | undefined, now: Date): boolean` — false when missing or unparseable; true when `now - createdAt < 7 days` (and not in the future by more than a day — clock skew tolerated).
  - `type StepView = { id: FirstWeekStepId; status: 'done' | 'open' | 'undecided' }`.
  - `type FirstWeekCardState = { kind: 'hidden' } | { kind: 'steps'; steps: StepView[] } | { kind: 'allSet' }`.
  - `resolveFirstWeekCard(a: { createdAt; now: Date; canEdit: boolean; visibleFeatureIds: ReadonlySet<string>; probes: Partial<Record<UsageProbe, boolean>>; settled: Partial<Record<UsageProbe, boolean>>; progress: FirstWeekProgress }): FirstWeekCardState` — hidden when outside the window, `!canEdit`, `progress.dismissed` or `progress.allSetShown`; steps filtered to visible features (none visible → hidden); a step is `done` if in `progress.done` or (settled && probe true), `open` if settled && probe false, else `undecided`; every visible step done → `allSet`.
  - `stepsToRecord(state, progress): FirstWeekStepId[]` — done-by-probe steps not yet in `progress.done`.
- Produces in `firstWeekStore.ts`: `FirstWeekProgress = { done: FirstWeekStepId[]; dismissed: boolean; allSetShown: boolean; endedOn: string | null /* YYYY-MM-DD */ }`; `useFirstWeekStore` with `progress`, `recordDone(ids)`, `dismiss(today: string)`, `markAllSetShown(today: string)`, `markEnded(today: string)` (sets `endedOn` only if null), `reset()`; MMKV key `first-week`, parsed defensively (bad JSON → empty progress), like `resolveForYouState`.

- [ ] **Step 1:** Write tests: `inFirstWeek` — day 0, day 6 23:59 true, day 7 false, null/`'garbage'` false; `resolveFirstWeekCard` — viewer hidden, dismissed hidden, allSetShown hidden, missing createdAt hidden; unsettled step `undecided` even when probe would be false; settled false → `open`; a step in `progress.done` stays `done` though its probe now reads false (data deleted / other account); hidden feature dropped; all done → `allSet`; `stepsToRecord` never records an undecided step; store — persists across re-creation from MMKV, bad JSON → empty, `markEnded` keeps the first date, `reset` clears.
- [ ] **Step 2:** Run `cd apps/mobile && npx jest firstWeekCard firstWeekStore` — expect FAIL.
- [ ] **Step 3:** Implement; add `createdAt` to the three `getProfile` merges in `authSessionActions.ts` and the reset to logout.
- [ ] **Step 4:** Run the same plus `npx jest authStoreLogout` — PASS; `npx tsc --noEmit -p apps/mobile` clean.
- [ ] **Step 5:** Commit `WIP first-week: model, store, registration date`.

### Task 2: The hook, readiness and the "For you" gate

**Files:**
- Create: `apps/mobile/src/features/firstWeek/firstWeekReadiness.ts`, `apps/mobile/src/features/firstWeek/useFirstWeekCard.ts`, `apps/mobile/src/features/firstWeek/openFirstWeekStep.ts`
- Modify: `apps/mobile/src/features/forYou/useForYouSuggestion.ts` (or its gate in `forYouGate.ts`) to take the first-week gate
- Test: `apps/mobile/src/features/firstWeek/__tests__/firstWeekReadiness.test.ts`, extend `apps/mobile/src/features/forYou/__tests__/` for the gate

**Interfaces:**
- Consumes: Task 1 model and store; `useFeatureContext()` (`visible`, `currentAccountId`), `useFeatureUsageState(probes, accountId)`; `useHydrationStore.hydratedAccountId` (`src/stores/hydrateTransactions.ts`); `pullStampForAccount` (`features/dashboard/dataReadiness.ts`) for expense/income on web; `walletStore.lastPullAt` on web; budget readiness the way `features/plan/planLoader.ts` `budgetsLoadedAccount` decides it; `goalStore.loadedAccountId`.
- Produces: `firstWeekProbesSettled(s: { accountId; isWeb: boolean; transactionsHydratedFor; expensePullFor; incomePullFor; walletPulled: boolean; budgetsLoadedFor; goalsLoadedFor }): Partial<Record<UsageProbe, boolean>>` — pure, account-scoped; native wallet = settled after transactions hydrated for the account.
- Produces: `forYouAllowedByFirstWeek(a: { cardVisible: boolean; endedOn: string | null; today: string }): boolean` — false while visible, false when `endedOn === today`, true otherwise.
- Produces: `useFirstWeekCard(opts: { enabled: boolean }): { state: FirstWeekCardState; open: (id: FirstWeekStepId, via: (route: string) => void) => void; dismiss: () => void }` — called ONCE per dashboard and passed down (as `useForYouSuggestion`); when `enabled` false, or a What's New spotlight was shown this session (`whatsNewStore.shownThisSession`), returns hidden and does no work; records ticks via `stepsToRecord` only when `state.kind !== 'hidden'`; on the first render of `allSet` calls `markAllSetShown(today)` + `markEnded(today)`; when the window has ended while not dismissed calls `markEnded(today)` once; loads goals once per account per session if `goalStore.loadedAccountId !== current` and no load is in flight.
- Produces: `openFirstWeekStep(step, deps: { markVisited(featureId: string): void; via(route: string): void })` — marks the feature visited then calls `via(step.route)` (mirror `openForYou`).
- "For you" consumes `forYouAllowedByFirstWeek`: `useForYouSuggestion` gets `firstWeekAllows: boolean` folded into `forYouActive`.

- [ ] **Step 1:** Write tests: `firstWeekProbesSettled` — settled for account A reads unsettled when current is B; web expense settled only with a pull stamp for the current account; web wallet unsettled until `walletPulled`; native wallet settled after hydration; goals settled only when `goalsLoadedFor === accountId`. `forYouAllowedByFirstWeek` — visible → false; ended today → false; ended yesterday → true; never ended & not visible → true. `openFirstWeekStep` marks visited before navigating.
- [ ] **Step 2:** Run `npx jest firstWeekReadiness forYou` — expect FAIL.
- [ ] **Step 3:** Implement the hook and the gate.
- [ ] **Step 4:** Run the same — PASS; tsc clean.
- [ ] **Step 5:** Commit `WIP first-week: hook, readiness, For you gate`.

### Task 3: Phone card and copy

**Files:**
- Modify: `apps/mobile/src/components/home/SetupChecklist.tsx` → renders `FirstWeekCardState` (title, rows with tick / open arrow / skeleton for undecided, ✕, the "all set" line); keep its `layout: 'card' | 'band'` prop
- Modify: `apps/mobile/src/components/home/DashboardMobile.tsx` — call `useFirstWeekCard({ enabled: true })` once, render the card above the widget list when `state.kind !== 'hidden'`, pass `firstWeekAllows` to `useForYouSuggestion`
- Modify: i18n `firstWeek.*` in 11 locales
- Test: `apps/mobile/src/features/firstWeek/__tests__/firstWeekCopy.test.ts`

**Interfaces:**
- Consumes: Task 2 hook; `router.push` as `via`.
- Copy keys (en values fixed; translate to all 11): `firstWeek.title` "Your first week", `firstWeek.steps.expense` "Add your first expense", `.receipt` "Scan a receipt", `.income` "Record an income", `.wallet` "Set your wallet balance", `.budget` "Set a budget", `.goal` "Set a savings goal", `firstWeek.allSet` "You're all set — you know your way around", `firstWeek.dismiss` "Hide".

- [ ] **Step 1:** Write tests: every `FIRST_WEEK_STEPS[i].labelKey` and `firstWeek.title/allSet/dismiss` exist in all 11 locales; no value contains a digit; every step route resolves to a file under `app/` (fs check, as `planActions.test.ts` does).
- [ ] **Step 2:** Run `npx jest firstWeekCopy` — expect FAIL.
- [ ] **Step 3:** Implement the card and the phone placement.
- [ ] **Step 4:** Run `npx jest firstWeekCopy localeParity fontFamilyGuard fontSizeScaleGuard hardcodedWhiteTextGuard` — PASS; tsc clean.
- [ ] **Step 5:** Commit `WIP first-week: phone card`.

### Task 4: Desktop — replace the setup checklist

**Files:**
- Modify: `apps/mobile/src/components/home/desktop/DashboardDesktop.tsx` (call `useFirstWeekCard({ enabled: <dashboard or first-run view shown> })` once; drop the old checklist inputs; pass `firstWeekAllows` to `useForYouSuggestion`), `DashboardRail.tsx` and `FirstRunPanel.tsx` (render the new card; step opens via `resolveDialogAction(route)` → dialog or navigate, as the rail's quick links do), `RailQuickLinks.tsx` / `features/dashboard/railQuickLinks.ts` comments, `features/onboarding/firstRunLayout.ts` if the band can no longer hold all steps in one row (band wraps or falls back to card — layout call)
- Delete: `apps/mobile/src/features/onboarding/resolveSetupSteps.ts`, its two tests, `checklistDismissed`/`dismissChecklist`/`resolveChecklistDismissed` in `firstRunStore.ts` (and their tests; the MMKV key is simply abandoned)
- Test: `apps/mobile/src/features/firstWeek/__tests__/firstWeekDesktop.test.ts`

**Interfaces:**
- Consumes: Task 2 hook, Task 3 card.

- [ ] **Step 1:** Write tests: every `FIRST_WEEK_STEPS` route except `/goals/new` resolves to a `{ kind: 'dialog' }` through `resolveDialogAction`, `/goals/new` to `navigate`; a grep-style test that no file under `src/` references `resolveSetupSteps` or `checklistDismissed`.
- [ ] **Step 2:** Run `npx jest firstWeekDesktop` — expect FAIL.
- [ ] **Step 3:** Implement and delete.
- [ ] **Step 4:** Run `npx jest firstWeek firstRun dashboard onboarding` — PASS; tsc clean; android bundle carries no desktop-only file.
- [ ] **Step 5:** Commit `WIP first-week: desktop replaces setup checklist`.

### Task 5: Verify, document, finish (controller)

- [ ] **Step 1:** Browser check on dev web (phone width via a 400px iframe and ≥1024): card renders, undecided rows while data is blocked (CORS), ✕ hides it for good, "For you" absent. Data does not load against prod from localhost.
- [ ] **Step 2:** `npm run lint`, `npm run typecheck`, full `npx jest`.
- [ ] **Step 3:** Final whole-branch review → one fix wave → scoped re-review.
- [ ] **Step 4:** finish-aba-task: issue `ABA-<max+1>`; wiki — a "First-week card" section on `docs/wiki/features/feature-catalog.md` (or its own page linked from index), update `desktop-dashboard.md` (setup checklist replaced) and `home-screen.md`, a log line; user docs — dashboard help section in 11 locales; `npm run generate:help` + `python docs/marketing/help/build_help.py` (`git add -f docs/marketing/help/site`).
- [ ] **Step 5:** Squash the WIP commits into `ABA-<N> Add the first-week card`; ask before pushing.
