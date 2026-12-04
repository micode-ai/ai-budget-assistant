# "For you" Slot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A home widget that shows at most one contextual suggestion of a feature the user has not tried, chosen on the device by fixed rules over the ABA-921 feature registry.

**Architecture:** Rules are data (`forYouRules.ts`), the decision is one pure function over a small persisted state (`selectForYou.ts` + an MMKV store), and a hook wires them to the catalog's existing visibility context and usage probes. The widget is one new `WidgetKey`, so the phone home list and the desktop rail (both render through `renderHomeWidget`) get it with no layout code of their own.

**Tech Stack:** Expo 54 / React Native / react-native-web, Zustand, MMKV, i18next (11 locales), Jest.

**Spec:** `docs/superpowers/specs/2026-12-04-for-you-slot-design.md` (approved). Builds on `docs/wiki/features/feature-catalog.md`.

## Global Constraints

- No numbers about the user's own behaviour in any copy or UI — word sentences only ("You scan receipts…", never "You scanned 12 receipts").
- Nothing leaves the device: the state lives in MMKV id `for-you`, is cleared on logout (`logoutAction` in `src/stores/authSessionActions.ts`, beside `useFeatureVisitStore.getState().reset()`), and is never sent.
- A rule is eligible only if: its trigger is true AND `isFeatureVisible(entry, ctx)` AND the feature is not "used" (visit ledger or its `usedWhen` probe, as the catalog computes it) AND not snoozed AND NOT (`entry.tier === 'pro'` and the user is on the free tier — Pro is never suggested to free users).
- Values: snooze `30` days; gap after a suggestion ends `3` days; month-end window = last `3` calendar days of the financial month, end day inclusive.
- Ending rules: opened (feature becomes "used") → current cleared and the 3-day gap starts; snoozed → 30-day snooze for that rule and the gap starts; ineligible for any other reason → current cleared silently, NO gap.
- No pick while: the widget is hidden, data is not ready (`ctx.readiness?.transactions === false`; absent = ready), or the What's New spotlight was shown this session. While not picking, the stored state is left untouched.
- Every visible string in all 11 locales `en de es fr pl ru ua be nl pt br` (use the `i18n-add-strings` skill).
- Repo rules (CLAUDE.md): typography through `theme.textStyles`/Montserrat, sizes in `FONT_SIZE_STEPS`; theme tokens, never hardcoded white; shared primitives `components/shared/Button`; a new `WidgetKey` needs `WIDGET_KEYS`, the `HomeWidgetSwitch` case and the exhaustive label maps (`WidgetsSettings.tsx`, `FocusColumn.tsx`); mobile and web must not break each other (shared code additive); `src/` never imports `app/`.
- Work on branch `development`; stage by explicit path (unrelated dirty files exist: `docs/product-ideas/*`, `docs/tech-debt/*`, `apps/api/dist/*`, `.claude/*`); WIP commits `WIP for-you: <task>`; never push.

## Review Focus

1. The pick survives an app restart and does not reshuffle — the same rule stays current until it ends (test in Task 2: `resolveForYou` keeps an eligible current even when a higher-priority rule became eligible).
2. The user opens the suggested feature from somewhere else → next evaluation clears it and starts the gap (Task 2 test: `used` current → `current: null`, `lastEndedOn: today`).
3. Account switch shared → personal while `purchase-requests` is current → it vanishes with no gap, and the next eligible rule can show the same day (Task 2 test).
4. A free user with shopping-list items never gets `basket-compare` (Task 3 test on `buildForYouCandidates`).
5. Local-date math across month ends and anchored financial months (Task 2 tests for `isInMonthEndWindow` and day arithmetic on `YYYY-MM-DD` strings, no `toISOString`).

---

### Task 1: Shared catalog context + two new usage probes

Extract what For-you needs from the catalog hook, behaviour unchanged, and add the two probes.

**Files:**
- Modify: `apps/mobile/src/features/catalog/featureRegistry.ts` (the `UsageProbe` union)
- Modify: `apps/mobile/src/features/catalog/featureUsageProbes.ts`
- Create: `apps/mobile/src/features/catalog/useFeatureContext.ts`
- Modify: `apps/mobile/src/features/catalog/useFeatureCatalog.ts` (use the extracted hooks; no behaviour change)
- Test: `apps/mobile/src/features/catalog/__tests__/featureUsageProbes.test.ts` (extend or create)

**Interfaces:**
- Produces:
  - `UsageProbe` gains `'multiCurrencyExpenses' | 'recurringExpenses'`.
  - `useFeatureContext(): { ctx: FeatureContext; visible: FeatureEntry[]; isFreeTier: boolean; currentAccountId: string | null; visited: Record<string, string> }` — the flag probes, account fields and tier exactly as `useFeatureCatalog` builds them today (moved, not copied).
  - `useFeatureUsage(probes: readonly UsageProbe[], accountId: string | null): Partial<Record<UsageProbe, boolean>>` — today's `useProbeResults` + `useUsageSeeds` + `mergeProbeAnswers`, moved out of `useFeatureCatalog.ts` and exported.

- [ ] **Step 1: Write failing tests** in `featureUsageProbes.test.ts` (mock the stores as the existing probe tests do):
  - `multiCurrencyExpenses` is `true` for live expenses in `PLN` and `EUR`; `false` for live expenses all in `PLN`; `false` when the second currency is only on an `isDeleted` row; `false` for no expenses.
  - `recurringExpenses` is `true` when a live expense has a non-empty `recurringId`; `false` when only a deleted row has one; `false` when none have one.
- [ ] **Step 2:** Run `cd apps/mobile && npx jest src/features/catalog/__tests__/featureUsageProbes` — expect FAIL (unknown probe).
- [ ] **Step 3:** Add both members to the union and both entries to `PROBES` in `featureUsageProbes.ts` (read `useExpenseStore.getState().expenses`, skip `isDeleted`). Add the two store-independent entries to any exhaustive probe maps the compiler then flags (e.g. seeding planners: they need no seed — the expense store is always loaded with the dashboard).
- [ ] **Step 4:** Create `useFeatureContext.ts` with `useFeatureContext` and `useFeatureUsage`, moving the code out of `useFeatureCatalog.ts`; make `useFeatureCatalog` call them. The catalog's output must be identical.
- [ ] **Step 5:** Run `npx jest src/features/catalog` and `npm run typecheck` — all PASS.
- [ ] **Step 6: Commit** `WIP for-you: shared catalog context and new probes`.

### Task 2: Rules, pure selector, month-end window, persisted store

**Files:**
- Create: `apps/mobile/src/features/forYou/forYouRules.ts`
- Create: `apps/mobile/src/features/forYou/selectForYou.ts`
- Create: `apps/mobile/src/stores/forYouStore.ts`
- Modify: `apps/mobile/src/stores/authSessionActions.ts` (reset on logout)
- Test: `apps/mobile/src/features/forYou/__tests__/selectForYou.test.ts`, `__tests__/forYouRules.test.ts`, `apps/mobile/src/stores/__tests__/forYouStore.test.ts`

**Interfaces:**
- Consumes: `UsageProbe` (Task 1), `FEATURE_REGISTRY`, `financialMonth` from `@budget/shared-utils`.
- Produces:
  ```ts
  // forYouRules.ts
  export type ForYouTrigger =
    | { probe: UsageProbe }
    | { condition: 'multipleAccounts' | 'sharedAccount' }
    | { monthEnd: true };
  export interface ForYouRule { id: string; featureId: string; trigger: ForYouTrigger }
  export const FOR_YOU_RULES: readonly ForYouRule[]; // priority order = array order
  export const FOR_YOU_SNOOZE_DAYS = 30;
  export const FOR_YOU_GAP_DAYS = 3;
  export const MONTH_END_WINDOW_DAYS = 3;
  export function isInMonthEndWindow(now: Date, anchorDay: number | null): boolean;

  // selectForYou.ts
  export interface ForYouState { currentRuleId: string | null; snoozedUntil: Record<string, string>; lastEndedOn: string | null } // dates 'YYYY-MM-DD' local
  export const EMPTY_FOR_YOU_STATE: ForYouState;
  export interface ForYouCandidate { ruleId: string; triggered: boolean; available: boolean; used: boolean } // available = visible && not pro-for-free
  export function resolveForYou(state: ForYouState, candidates: readonly ForYouCandidate[], today: string): { showRuleId: string | null; next: ForYouState };
  export function snoozeForYou(state: ForYouState, ruleId: string, today: string): ForYouState;
  export function addDays(day: string, n: number): string; // local-calendar arithmetic on 'YYYY-MM-DD'

  // forYouStore.ts (Zustand + MMKV id 'for-you', key 'state')
  useForYouStore: { state: ForYouState; setState(next: ForYouState): void /* no-op + no write when deep-equal */; reset(): void }
  export function resolveForYouState(read: (key: string) => string | undefined): ForYouState; // unreadable → EMPTY
  ```
- Rules, in this order (ids are permanent: persisted and i18n keys):
  `price-check` → `receipt-price-check` {probe:'receiptExpenses'}; `inflation` → `inflation-index` {probe:'receiptExpenses'}; `installments` → `installments` {probe:'debts'}; `all-accounts` → `all-accounts` {condition:'multipleAccounts'}; `rate-alerts` → `rate-alerts` {probe:'multiCurrencyExpenses'}; `subscriptions` → `subscriptions` {probe:'recurringExpenses'}; `purchase-requests` → `purchase-requests` {condition:'sharedAccount'}; `basket-compare` → `basket-compare` {probe:'shoppingItems'}; `real-salary` → `real-salary` {probe:'incomes'}; `close-out` → `close-out` {monthEnd:true}.

- [ ] **Step 1: Write failing tests.**
  - `forYouRules.test.ts`: every `featureId` exists in `FEATURE_REGISTRY`; rule ids unique; order equals the list above. `isInMonthEndWindow`: anchor `null` → 2026-12-29, 12-30, 12-31 true, 12-28 false, 2027-02-26 true (Feb has 28 days), 02-25 false; anchor `10` → 2026-12-07, 12-08, 12-09 true, 12-10 false, 12-06 false.
  - `selectForYou.test.ts` (today `'2026-12-04'` unless stated):
    - empty state, candidates `[a: triggered/available/!used, b: same]` → shows `a`, `next.currentRuleId === 'a'`.
    - current `b` still eligible while `a` became eligible → still shows `b` (no reshuffle).
    - current `a` now `used` → `showRuleId` null this call, `next = {current:null, lastEndedOn:'2026-12-04'}`; a later call on `'2026-12-06'` shows nothing; on `'2026-12-07'` shows the next eligible.
    - current `a` now `available:false` (or `triggered:false`) → shows the next eligible `b` on the SAME call, `lastEndedOn` unchanged.
    - snoozed rule (`snoozedUntil[a] = '2027-01-03'`) is skipped until `'2027-01-03'` inclusive and eligible from `'2027-01-04'`.
    - `snoozeForYou(state,'a','2026-12-04')` → `snoozedUntil.a === '2027-01-03'`, `currentRuleId null`, `lastEndedOn '2026-12-04'`.
    - candidates with `used: true` or `available: false` never become current; all ineligible → `showRuleId null`, state unchanged (same object identity is fine but not required).
    - `addDays('2026-12-30', 3) === '2027-01-02'`; `addDays('2027-03-27', 3) === '2027-03-30'` (DST week).
  - `forYouStore.test.ts`: `resolveForYouState` returns EMPTY for missing/garbage/array JSON and drops non-string dates; `setState` persists, `reset` clears MMKV and state.
- [ ] **Step 2:** Run `cd apps/mobile && npx jest src/features/forYou src/stores/__tests__/forYouStore` — FAIL.
- [ ] **Step 3:** Implement the three files. `resolveForYou` algorithm (the only non-obvious logic):
  ```
  eligible(c) = c.triggered && c.available && !c.used && !(snoozedUntil[c.ruleId] >= today)
  if current: c = candidate(current)
     if c && eligible(c): return show current, state
     if c && c.used: state' = {...state, current:null, lastEndedOn: today}; return show null, state'
     state = {...state, current:null}            // other reason: no gap, fall through
  if lastEndedOn && today < addDays(lastEndedOn, FOR_YOU_GAP_DAYS): return show null, state
  first = first eligible in candidate order; if none: return null, state
  return show first, {...state, current: first}
  ```
  Dates compare as `YYYY-MM-DD` strings; `addDays` builds a local `Date(y, m-1, d+n)` and formats locally (never `toISOString`). `isInMonthEndWindow` uses `financialMonth(now, anchorDay).end` and compares local calendar days: window = `[end − (MONTH_END_WINDOW_DAYS−1) days, end]`.
- [ ] **Step 4:** Add `useForYouStore.getState().reset()` to `logoutAction` next to the feature-visit reset.
- [ ] **Step 5:** Run the tests and `npm run typecheck` — PASS.
- [ ] **Step 6: Commit** `WIP for-you: rules, selector and store`.

### Task 3: Hook, widget, desktop rail, copy

**Files:**
- Create: `apps/mobile/src/features/forYou/buildForYouCandidates.ts` (pure)
- Create: `apps/mobile/src/features/forYou/useForYouSuggestion.ts`
- Create: `apps/mobile/src/components/home/widgets/ForYouCard.tsx`
- Modify: `apps/mobile/src/stores/widgetVisibilityStore.ts` (`'forYou'` FIRST in `WIDGET_KEYS`)
- Modify: `apps/mobile/src/components/home/HomeWidgetSwitch.tsx` (case `'forYou'`)
- Modify: `apps/mobile/src/components/settings/widgets/WidgetsSettings.tsx`, `apps/mobile/src/components/home/desktop/FocusColumn.tsx` (label maps)
- Modify: `apps/mobile/src/stores/whatsNewStore.ts` (non-persisted `shownThisSession: boolean` + `markShownThisSession()`), `apps/mobile/src/hooks/useWhatsNewSpotlight.ts` (call it when an entry is activated)
- Modify: `apps/mobile/src/i18n/locales/*.ts` (11)
- Test: `apps/mobile/src/features/forYou/__tests__/buildForYouCandidates.test.ts`; update any widget-key/label exhaustiveness tests the change breaks

**Interfaces:**
- Consumes: `useFeatureContext`, `useFeatureUsage` (Task 1); `FOR_YOU_RULES`, `isInMonthEndWindow`, `resolveForYou`, `snoozeForYou`, `useForYouStore` (Task 2); `isFeatureVisible`, `resolveFeatureStatus`/visit ledger, `featureHref`, `readAnchorDay`.
- Produces:
  ```ts
  export function buildForYouCandidates(a: {
    rules: readonly ForYouRule[]; ctx: FeatureContext; isFreeTier: boolean;
    visited: Record<string, string>; probes: Partial<Record<UsageProbe, boolean>>; now: Date; anchorDay: number | null;
  }): ForYouCandidate[];
  export function useForYouSuggestion(a: { enabled: boolean; ready: boolean }):
    | { rule: ForYouRule; entry: FeatureEntry; href: string; notNow: () => void }
    | null;
  ```
- Copy keys (all 11 locales): `forYou.title` ("For you"), `forYou.tryIt` ("Try it"), `forYou.notNow` ("Not now"), `forYou.widgetLabel` (widget settings label), `forYou.rules.<ruleId>.body` for the 10 rule ids — one sentence each, the "because" plus what the feature does, word-only. English bodies:
  - `price-check`: "You scan receipts — compare each line with what you paid before."
  - `inflation`: "You scan receipts — see how your own prices change over time."
  - `installments`: "You track debts — keep buy-now-pay-later and instalments next to them."
  - `all-accounts`: "You have several accounts — see them all together in one view."
  - `rate-alerts`: "You spend in several currencies — get notified when a rate hits your target."
  - `subscriptions`: "You have recurring expenses — track subscriptions and their renewal dates."
  - `purchase-requests`: "You share this account — agree on bigger purchases before buying."
  - `basket-compare`: "You keep a shopping list — find which store is cheapest for the whole basket."
  - `real-salary`: "You record income — see what your salary is really worth after prices."
  - `close-out`: "The month is ending — close it in a few steps before the next one starts."
  Card title = the feature's catalog title (`featureCatalog.features.<id>.title`, whatever key the catalog uses).

- [ ] **Step 1: Write failing tests** `buildForYouCandidates.test.ts`:
  - `{probe:'receiptExpenses'}` rule: `triggered` mirrors `probes.receiptExpenses === true` (missing → false).
  - `{condition:'sharedAccount'}`: `triggered` true for `accountType 'shared'`, false for `'personal'`.
  - `{condition:'multipleAccounts'}`: true at `accountCount 2`, false at `1`.
  - `{monthEnd:true}`: uses `isInMonthEndWindow(now, anchorDay)` (2026-12-30, null → true; 2026-12-15 → false).
  - Free user + `basket-compare` (registry `tier: 'pro'`) → `available: false`; paid user → `available: true`.
  - Feature hidden by `isFeatureVisible` (e.g. `purchase-requests` when its `when` fails, `canEdit:false` if applicable) → `available: false`.
  - `used`: true when `visited[featureId]` exists, or when the entry's `usedWhen` probe answered true (e.g. `installments` with `probes.installments === true`); false otherwise.
- [ ] **Step 2:** Run `npx jest src/features/forYou` — FAIL.
- [ ] **Step 3:** Implement `buildForYouCandidates`.
- [ ] **Step 4:** Implement `useForYouSuggestion`: when `!enabled || !ready || useWhatsNewStore.shownThisSession` return null and do nothing. Otherwise: `useFeatureContext()`; probes = `useFeatureUsage` over the union of rule-trigger probes and the suggested entries' `usedWhen` probes; `today` = local `YYYY-MM-DD` (recomputed per render is fine); `resolveForYou(...)`; if `next` differs from the stored state, `setState(next)` in an effect (never during render). `href` via `featureHref(entry, currentAccountId)`; if it is null treat the rule as unavailable. `notNow` → `setState(snoozeForYou(...))`.
- [ ] **Step 5:** `ForYouCard.tsx` (Spec "Surfaces"): a card with the feature's registry icon, `forYou.title` caption, the feature title, the rule body, a primary `components/shared/Button` "Try it" (`router.push(href)`) and a "Not now" text button; card body press = Try it. Renders `null` when the hook returns null (no empty card). Takes `ready: boolean` prop. Accessibility: buttons have labels; the card is one region labelled by the title. Fits the 300px desktop rail and a 360dp phone.
- [ ] **Step 6:** Wire the widget: `'forYou'` first in `WIDGET_KEYS` (visible by default); `HomeWidgetSwitch` case `'forYou'` → `widgetVisibility.forYou ? <ForYouCard key="forYou" ready={ctx.readiness?.transactions !== false} /> : null` (and pass `enabled` from visibility to the hook); labels `t('forYou.widgetLabel')` in both label maps. Do not add it to `FOCUS_COLUMN_KEYS` (it belongs to the rail on desktop).
- [ ] **Step 7:** What's New: in `useWhatsNewSpotlight`, when an entry is activated call `useWhatsNewStore.getState().markShownThisSession()`; the field is not persisted and resets per app session.
- [ ] **Step 8:** i18n keys above in all 11 locales (real orthography; pt European, br Brazilian).
- [ ] **Step 9:** Run full `npx jest`, `npm run typecheck`, `npx eslint <touched files>` — PASS.
- [ ] **Step 10: Commit** `WIP for-you: widget and copy`.

### Task 4: Verify, document, finish (controller)

- [ ] **Step 1:** Browser check on `npm run dev:web` (Expo with file watching — never `CI=1`): desktop rail shows the card when a rule fires (e.g. an account with receipt expenses); "Not now" hides it and nothing new appears the same day; opening the feature removes it; the widget toggle in Settings → Widgets hides it; no card while the What's New spotlight showed this session.
- [ ] **Step 2:** `npm run lint`, `npm run typecheck`, full `npx jest`.
- [ ] **Step 3:** Final whole-branch review → one fix wave → scoped re-review.
- [ ] **Step 4:** finish-aba-task: issue `ABA-<max+1>`; wiki — a "For you" section on `docs/wiki/features/feature-catalog.md` (invariants: rule ids permanent; no numbers; Pro never suggested to free; state device-local and reset on logout; ending rules) plus a log line; user docs — a short "For you" paragraph in `user_docs/<lang>/02-dashboard.md` ×11; `npm run generate:help` + `python docs/marketing/help/build_help.py` (`git add -f docs/marketing/help/site`).
- [ ] **Step 5:** Squash the WIP commits since the last pushed commit into `ABA-<N> Add the For you suggestion on the home screen`; ask before pushing.
