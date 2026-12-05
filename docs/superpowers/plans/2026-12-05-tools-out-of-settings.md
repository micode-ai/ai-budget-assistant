# Tools out of Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the "My tools" group from Settings; Shopping list, Purchase requests and Groups become Plan sections, and the Wallet gets a permanent row in the account menu.

**Architecture:** The Plan tab's pure model (`src/features/plan/planSections.ts`, `planLoader.ts`, `planSummaries.ts`) gains three section ids mapped from existing catalog entries of other groups; new summary components reuse `PlanSection`/`PlanSectionCard` on phone and the desktop board. `AccountSwitcher` (used by the phone hero and `WebTopBar`) gains a Wallet row. `settingsRegistry.ts` drops the `tools` group.

**Tech Stack:** Expo / React Native web, Zustand, expo-router, Jest, i18next (11 locales).

**Spec:** `docs/superpowers/specs/2026-12-05-tools-out-of-settings-design.md`

## Global Constraints

- Phone and desktop web (≥1024) ship together; shared code changes are additive (mobile and web must not break each other).
- No numbers about the user's own behaviour in copy; the user's items and money (item names, balances, amounts) may be shown.
- Readiness: a section shows a skeleton until its store answered for the current account (groups: for the current user); a failed load is never "empty" (`sectionState` / `storeOutcome`).
- Plan loads stores at most once per account per session, sequentially through `planRunner` (web proxy rate limit).
- Visibility follows the catalog unchanged (`when`, tier, flags, account type, role); `purchase-requests` has `when: ['sharedAccount']`.
- Viewer / archived trip (`canEdit` false): no "+" — except where the destination itself allows the write to viewers (shopping-list items: viewers may add; groups: not account-scoped, "+" always shown).
- Seeing a section does not mark a feature visited; opening it (row, "+", "See all") does.
- i18n: every new key in all 11 locales (`en de es fr pl ru ua be nl pt br`); no digits in values; typography rules (Montserrat family, `FONT_SIZE_STEPS`), theme tokens, shared primitives.
- Catalog groups do NOT change (`shopping-list`: prices, `purchase-requests`: together, `shared-groups`: together, `wallet`: money).
- Commit messages in English; never stage `apps/api/dist/tsconfig.tsbuildinfo`, `docs/product-ideas/*`, `docs/tech-debt/*`, `.claude/scheduled_tasks.lock`.

## Review Focus

1. A user on a personal account: no Purchase requests section, and no gap on the desktop board.
2. A user with no groups / no shopping lists: the section shows its inviting empty line with "+", only after the store answered.
3. Switching account while Plan is open: shopping and purchase-request sections never show the previous account's rows (groups are user-scoped and may stay).
4. A user who hid the `wallets`/`netCapital` widgets and the wallet quick actions still reaches the wallet from the account menu on phone and desktop.
5. Pending purchase requests: the dot that was on the Settings row now shows on the Plan section header, and nowhere in Settings.

---

### Task 1: Plan model — three new sections

**Files:**
- Modify: `apps/mobile/src/features/plan/planSections.ts`, `planLoader.ts`, `planSummaries.ts`, `usePlanData.ts` (and `planRoutes.ts` if a route constant is added)
- Modify: `apps/mobile/src/stores/purchaseRequestStore.ts`, `apps/mobile/src/stores/shoppingListStore.ts`, `apps/mobile/src/stores/groupStore.ts` (loaded-for stamps)
- Test: `apps/mobile/src/features/plan/__tests__/planSections.test.ts`, `planLoader.test.ts`, `planSummaries.test.ts`, `planActions.test.ts`

**Interfaces:**
- Produces: `PlanSectionId = 'budgets' | 'goals' | 'debts' | 'groups' | 'subscriptions' | 'wishlist' | 'shopping' | 'purchase-requests' | 'close-out'` with `SECTION_ORDER` exactly in that order.
- Produces: `PLAN_SECTION_OF` adds `'shared-groups': 'groups'`, `'shopping-list': 'shopping'`, `'purchase-requests': 'purchase-requests'`.
- Produces: `PLAN_SECTION_ACTIONS` adds `groups: { add: '/groups/new', seeAll: '/groups' }`, `shopping: { add: SHOPPING_ADD_ROUTE, seeAll: '/shopping-list' }`, `'purchase-requests': { add: '/purchase-requests/new', seeAll: '/purchase-requests' }`.
- Produces: `buildPlan(visible)` — an entry whose id is in `PLAN_SECTION_OF` creates its section whatever its group; only `group === 'plan'` entries without a section become tools.
- Produces: `PlanStoreKey` adds `'groups' | 'shopping' | 'purchaseRequests'` (appended to `PLAN_STORE_ORDER` after `wishlist`); stores expose `loadedAccountId: string | null` (purchase requests, shopping list) and `loadedForUserId: string | null` (groups), set only on a successful load for that account/user and cleared in `reset()`.
- Produces pure selectors in `planSummaries.ts`: `shoppingRows(items, max = 3): { id: string; name: string }[]` (unchecked items of the active list, list order); `purchaseRequestRows(requests, userId, max = 3)` (pending only, ones the user has not voted on and did not create first, then newest); `groupRows(groups, max = 3)` (with the user's balance if the store carries one, else name only).

- [ ] **Step 1: Write failing tests**
  - `planSections.test.ts`: `buildPlan` with entries `shopping-list` (group prices), `purchase-requests` (together), `shared-groups` (together) yields sections in `SECTION_ORDER`; none of them appears in `tools`; without the `purchase-requests` entry (personal account — catalog hid it) there is no `'purchase-requests'` section.
  - `planActions.test.ts`: the three new action pairs exactly as in Interfaces.
  - `planLoader.test.ts`: `planLoadsDue` returns the new keys in order after `wishlist`; groups count as loaded by user id, not account id.
  - `planSummaries.test.ts`: `shoppingRows` skips checked items and caps at 3; `purchaseRequestRows` drops non-pending, puts "awaiting my vote" first; `groupRows` caps at 3.
- [ ] **Step 2: Run `npx jest src/features/plan` from `apps/mobile`** — expected FAIL on the new cases.
- [ ] **Step 3: Implement** the Interfaces above. `SHOPPING_ADD_ROUTE`: if the shopping-list screen already accepts a param that opens its add field, use it; otherwise add an additive `?add=1` read by both shopping-list layouts that focuses/opens the add-item input (the wishlist precedent, `WISHLIST_ADD_ROUTE`) — without the param the screen behaves exactly as today. Wire the three loads into the Plan loader the way `wishlist` is wired (`usePlanData`), sequential via `planRunner`.
- [ ] **Step 4: Run `npx jest src/features/plan src/stores` and `npx tsc --noEmit`** — expected PASS / clean.
- [ ] **Step 5: Commit** `git commit -m "Plan model: shopping, purchase-request and group sections"`

### Task 2: Plan sections on phone and desktop

**Files:**
- Create: `apps/mobile/src/components/plan/sections/ShoppingSummary.tsx`, `PurchaseRequestsSummary.tsx`, `GroupsSummary.tsx`
- Modify: `apps/mobile/src/components/plan/PlanMobile.tsx`, `apps/mobile/src/components/plan/desktop/PlanDesktop.tsx`, `apps/mobile/src/components/plan/PlanSection.tsx` / `PlanSectionCard.tsx` (only an optional header dot prop, additive), `apps/mobile/src/i18n/locales/*.ts` (11)
- Test: `apps/mobile/src/components/plan/__tests__/planDesktopColumns.test.ts` and a render/unit test for the header dot if the section components have tests

**Interfaces:**
- Consumes: Task 1's ids, actions, selectors, stamps.
- Produces: i18n keys `plan.sections.shopping.title|empty`, `plan.sections.purchaseRequests.title|empty`, `plan.sections.groups.title|empty` (follow the existing `plan.sections.*` shape in `en.ts`), and `PlanSection` optional prop `attention?: boolean` drawing a dot beside the title.

- [ ] **Step 1: Write failing tests** — `planDesktopColumns.test.ts`: `splitPlanColumns` with all nine ids keeps budgets and goals side by side and places every id once; with `'purchase-requests'` absent no slot is left empty. Add a test that the purchase-requests header `attention` is true exactly when `purchaseRequestStore.pendingCount > 0` (pure helper if components are untested).
- [ ] **Step 2: Run** `npx jest src/components/plan src/features/plan` — FAIL.
- [ ] **Step 3: Implement** the three summaries in the style of `WishlistSummary`/`DebtsSummary` (header, "+", "See all →", rows, inviting empty line, skeleton via `sectionState`); render them in `PlanMobile` and `PlanDesktop` through the section switch; rows open the item's screen (`/shopping-list`, `/purchase-requests/[id]`, `/groups/[id]`). The dot uses the same `pendingCount` source the Settings row used (`loadPendingCount`), no number in text. Add the i18n keys in all 11 locales.
- [ ] **Step 4: Run** `npx jest src/components/plan src/features/plan src/i18n` and `npx tsc --noEmit` — PASS / clean (`localeParity`, no-digits test for `plan.*` if present).
- [ ] **Step 5: Commit** `git commit -m "Plan: shopping list, purchase requests and groups sections"`

### Task 3: Wallet in the account menu; tools leave Settings

**Files:**
- Modify: `apps/mobile/src/components/AccountSwitcher.tsx`, `apps/mobile/src/features/settings/settingsRegistry.ts`, `apps/mobile/src/components/settings/SettingsHubMobile.tsx`, `apps/mobile/src/components/settings/SettingsNav.tsx`, `apps/mobile/src/i18n/locales/*.ts` (11)
- Test: `apps/mobile/src/features/settings/__tests__/settingsRegistry.test.ts`, an AccountSwitcher test if one exists (else a pure helper test)

**Interfaces:**
- Produces: i18n key `accountSwitcher.wallet` (or the switcher's existing namespace) — "Wallet" in 11 locales.

- [ ] **Step 1: Write failing tests** — `settingsRegistry.test.ts`: no entry has `group: 'tools'`; no entry key in `['wallet','shoppingList','purchaseRequests','groups']`; `SETTINGS_GROUPS` has no `tools`; `/wallet`, `/shopping-list`, `/purchase-requests`, `/groups` are not in `ENTRY_POINT_ONLY_ROUTES` unless another non-Settings reason is documented beside them.
- [ ] **Step 2: Run** `npx jest src/features/settings` — FAIL.
- [ ] **Step 3: Implement** — remove the `tools` group and its four rows (and the now-dead purchase-request badge code in `SettingsHubMobile`/`SettingsNav`); add a Wallet row to `AccountSwitcher`'s menu below the account list, above the display-currency block, same row style as "Manage accounts", closing the menu and `router.push('/wallet')`; shown for every role and account type.
- [ ] **Step 4: Run** `npx jest src/features/settings src/components src/i18n` and `npx tsc --noEmit` — PASS / clean.
- [ ] **Step 5: Commit** `git commit -m "Wallet in the account menu; tools leave Settings"`

### Task 4: Docs (controller)

- [ ] Wiki: `docs/wiki/features/plan-tab.md` (sections, loader keys), `settings-desktop-shell.md` (no tools group), the pages for wallet, shopping list, purchase requests, shared groups (their doors), `feature-catalog.md` if it lists doors; one line in `docs/wiki/log.md`.
- [ ] User docs: help sections that say "Settings → Wallet / Shopping list / Purchase requests / Groups" in 11 locales; `npm run generate:help` and the help site rebuild per the `add-help-section` skill.
- [ ] Commit `git commit -m "Docs: tools out of Settings"`; squash all task commits into one `ABA-{N} Move the tools out of Settings` commit at the end.
