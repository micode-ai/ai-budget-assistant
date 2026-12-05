# Context Hints — Wave 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The context-hint mechanism plus the first five hints (H1 switcher row, H2 home-total caption, H4 similar categories → merge, H6 merchant variants, H7 move the rest after a manual recategorise), phone and desktop web.

**Architecture:** A pure hint core on the device (types, dismiss ledger in MMKV, one-hint-per-screen selector, silence rules) drawn through one `ContextHint` primitive placed in named slots. History-based facts come from a new free, deterministic, cached `GET /insights/hints`: an account part (similar category pairs) and a user part (other counted accounts active in a date range).

**Tech Stack:** NestJS 10 + Prisma 5 + Redis (`CacheService`); Expo 54 RN + web, Zustand + MMKV, i18next (11 locales), jest.

**Spec:** `docs/superpowers/specs/2026-12-05-context-hints-design.md` (approved; this plan is its Wave 1).

## Global Constraints

- No numbers about the user's own behaviour in any copy; the user's own data (category, merchant names) may be named. Pinned by a copy test like `firstWeekCopy`.
- Telemetry is never visible to users.
- Every surface ships phone AND desktop web (≥1024, `isDesktopWeb`).
- Suggest only: every hint opens the existing confirm flow; nothing changes without the user.
- One hint per screen, no app-wide cap. ✕ dismisses `hintId:subject` forever; acting on it (action completed) dismisses it too. H1 is permanent, no ✕.
- No hint for a write action when `useAccountStore.getState().canEdit()` is false; none on the demo account (`isDemoAccountId`); none on a screen showing the first-week card or an anomaly alert; none in a What's New spotlight session.
- A hint is decided only from data loaded/answered for the CURRENT account; a failed load shows nothing.
- "Counted accounts" = the set the all-accounts screen sums: the caller's memberships, not encrypted, not in the device exclusion list (`resolveExcludedAccounts`); viewer accounts count; archived trips not counted on the device (`AccountSwitcher`'s visible list).
- Server hints are silent on an account with `encryptionTier >= 1`.
- `/insights/hints`: `JwtAuthGuard + AccountContextGuard`, no tier guard, no LLM. Account part keyed via `buildChatCacheKey('hints', accountId, await getChatCacheVersion(cache, accountId), baseCurrency, argsJson)`; user part keyed `hints:user:{userId}:{from}:{to}:{excludeSorted}`; both TTL 600 s.
- The client fetches `/insights/hints` at most once per account per session (plus after a category merge), never in parallel with the dashboard burst (sequential, web proxy rate limit).
- No runtime import of `@budget/shared-utils` in `apps/api` (`import type` only). New mobile keys in all 11 locales with real orthography.
- A text style that sets `fontSize` sets a Montserrat family (typography guard); no hardcoded white ink.
- H6 shares `merchantSuggestionStore` dismissals unchanged.

## Review Focus

1. Account switch A → B while the hints response for A is in flight: B must never show A's pairs (response stamped with its accountId, dropped if stale) — test in Task 2.
2. A category pair where one category was deleted or merged after the response: the hint must not open a merge sheet on a dead category — filter pairs against live store categories before showing (Task 4 test).
3. Viewer / archived trip: H4, H6, H7 hidden (writes); H1, H2 still shown (reads) — tests in Tasks 2/3.
4. Encrypted account: server returns no pairs even if names/merchants exist (ciphertext) — Task 1 test.
5. H7 when the merchant has no learned rule yet (first manual edit races the rule write) or the preview is empty: show nothing, never an empty modal — Task 5 test.

---

### Task 1: `GET /insights/hints` (server) and its shared type

**Files:**
- Create: `packages/shared-types/src/dto/hints.ts` (export from `packages/shared-types/src/dto/index.ts`)
- Create: `apps/api/src/modules/insights/context-hints.util.ts`, `context-hints.util.spec.ts`
- Create: `apps/api/src/modules/insights/context-hints.service.ts`, `context-hints.service.spec.ts`
- Modify: `apps/api/src/modules/insights/insights.controller.ts`, `insights.module.ts`

**Interfaces:**
- Produces (shared-types):
  ```ts
  export interface SimilarCategoryPair {
    sourceId: string; targetId: string;          // smaller → larger by live expense row count
    reason: 'sharedMerchants' | 'sameName';
    sharedMerchants: string[];                    // display names, at most 2, most frequent first; [] for sameName
  }
  export interface ContextHintsResponse {
    accountId: string;
    similarCategories: SimilarCategoryPair[];
    otherAccountsActive: boolean;
  }
  ```
- Produces (api util, pure): `findSimilarCategoryPairs(categories: {id; name; type}[], rows: {categoryId: string; merchant: string | null}[]): SimilarCategoryPair[]`; `normalizeCategoryName(name: string): string` (lower case, NFD diacritics stripped, emoji and punctuation removed, whitespace collapsed).
- Route: `GET /insights/hints?from=YYYY-MM-DD&to=YYYY-MM-DD&exclude=id1,id2` → `ContextHintsResponse`.

Rules (spec H4): same `type`, both live; `sharedMerchants` pair when ≥ 3 distinct merchant keys (`merchant.trim().toLowerCase()`) each have rows in both AND rows of the smaller category whose merchant is shared are ≥ 60% of the smaller category's rows; `sameName` pair when `normalizeCategoryName` is equal and non-empty. A category appears in at most one pair (strongest first: sameName, then most shared merchants). Rows: account's expenses, `isDeleted=false`, `isPlanned=false`, `isSplitReceivable=false`, all history. Encrypted account (`encryptionTier >= 1`) → `similarCategories: []`. `otherAccountsActive`: any counted account other than the current one (memberships minus `exclude`, `encryptionTier = 0`) has a live non-planned expense or income with `date` in `[from, to]`; missing/invalid `from`/`to` → `false`.

- [ ] **Step 1: Failing util tests** in `context-hints.util.spec.ts`:
  - `pairs two expense categories sharing three merchants that cover most of the smaller one` → one pair, source = smaller, `reason: 'sharedMerchants'`, `sharedMerchants.length === 2`.
  - `does not pair on two shared merchants` → `[]`.
  - `does not pair when shared merchants are under 60% of the smaller category` → `[]`.
  - `pairs equal names after normalisation ("Café 🍔" / "cafe")` → `reason: 'sameName'`.
  - `never pairs an expense with an income category` → `[]`.
  - `a category is in at most one pair`.
- [ ] **Step 2:** `npx jest src/modules/insights/context-hints.util.spec.ts` → FAIL.
- [ ] **Step 3:** Implement the util.
- [ ] **Step 4: Failing service tests** (`context-hints.service.spec.ts`, mocked Prisma + `CacheService`): `returns no pairs on an encrypted account`; `otherAccountsActive is true when another counted account has an expense in range`; `ignores excluded and encrypted accounts for otherAccountsActive`; `serves the account part from cache keyed by the account version`; `is false for a missing range`.
- [ ] **Step 5:** Implement `ContextHintsService.getHints(accountId: string, user: {id: string; currencyCode: string}, q: {from?: string; to?: string; exclude: string[]}): Promise<ContextHintsResponse>`; add the controller route (parse `exclude` as comma list) and the provider.
- [ ] **Step 6:** `npx jest src/modules/insights` and `npx tsc --noEmit -p apps/api` → PASS.
- [ ] **Step 7: Commit** `WIP hints: server endpoint`.

### Task 2: Mobile hint core — types, ledger, selector, loader, primitive

**Files:**
- Create: `apps/mobile/src/features/contextHints/hintTypes.ts`, `selectHint.ts`, `hintSilence.ts`, `useContextHints.ts`
- Create: `apps/mobile/src/stores/contextHintStore.ts`
- Create: `apps/mobile/src/components/shared/ContextHint.tsx`
- Modify: `apps/mobile/src/services/analytics.api.ts` (add `getContextHints`), `apps/mobile/src/stores/authSessionActions.ts` (logout reset beside `useForYouStore.getState().reset()`)
- Modify: 11 locale files — `contextHints.dismiss` ("Hide").
- Test: `apps/mobile/src/features/contextHints/__tests__/selectHint.test.ts`, `contextHintStore.test.ts`, `useContextHintsLoad.test.ts`, `contextHintsCopy.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type HintId = 'allAccountsSwitcher' | 'homeTotalOneAccount' | 'similarCategories' | 'merchantVariants' | 'moveTheRest';
  export type HintSlot = 'switcherMenu' | 'homeTotal' | 'categoriesList' | 'categoryBreakdown' | 'merchantFilter' | 'expenseDetail';
  export interface HintCandidate { id: HintId; slot: HintSlot; subject: string; write: boolean; permanent?: boolean }
  export interface HintSilence { canEdit: boolean; demo: boolean; firstWeekVisible: boolean; anomalyVisible: boolean; whatsNewSession: boolean }
  export function isSilenced(c: HintCandidate, s: HintSilence): boolean;   // write && !canEdit, demo, first-week/anomaly/whatsNew (permanent hints exempt)
  export function selectHint(candidates: HintCandidate[], dismissed: ReadonlySet<string>, s: HintSilence): HintCandidate | null; // first not dismissed (`${id}:${subject}`), not silenced; candidate order = priority
  // store (MMKV id 'context-hints', key 'dismissed'):
  useContextHintStore: { dismissed: Set<string>; dismiss(id: HintId, subject: string): void; reset(): void }
  // loader:
  useContextHints(range: {from: string; to: string} | null): { data: ContextHintsResponse | null } // null until answered for the CURRENT account; once per account per session
  export function invalidateContextHints(): void   // same module; next render refetches (called after a completed merge)
  // primitive:
  ContextHint({ text: string; actionLabel: string; onAction(): void; onDismiss?: () => void; variant?: 'card' | 'inline' })
  ```
- [ ] **Step 1: Failing tests:** `selectHint` — `returns the first undismissed candidate`, `skips a dismissed subject but shows a new subject of the same hint`, `hides write hints when canEdit is false but keeps read hints`, `hides everything on the demo account`, `keeps a permanent hint under first-week and anomaly silence`. Store — `persists dismissals per id:subject`, `reset clears them`. Loader — `drops a response whose accountId is not the current account` (Review Focus 1), `does not refetch for the same account in a session`. Copy — `contextHints.* has no digits in any locale`.
- [ ] **Step 2:** `npx jest src/features/contextHints` → FAIL.
- [ ] **Step 3:** Implement; `ContextHint` uses `theme.textStyles`, `components/shared/Button` for the action, an ✕ `Pressable` with `accessibilityLabel={t('contextHints.dismiss')}`; desktop variant per the rail card style in `docs/contracts/desktop-web-design-language.md`.
- [ ] **Step 4:** `npx jest src/features/contextHints src/stores && npx tsc --noEmit -p apps/mobile` → PASS.
- [ ] **Step 5: Commit** `WIP hints: mobile core`.

### Task 3: H1 switcher row and H2 home-total caption

**Files:**
- Modify: `apps/mobile/src/components/AccountSwitcher.tsx` (first menu row when counted accounts ≥ 2; phone and `desktop` prop both)
- Modify: `apps/mobile/src/components/home/widgets/IncomeExpensesCard.tsx` (caption slot `homeTotal`), and its callers' data: `useHomeScreenData` passes the card range to `useContextHints`
- Modify: `apps/mobile/src/features/forYou/useForYouSuggestion.ts` (option `suppressedFeatureIds?: string[]`; `DashboardMobile.tsx` / `DashboardDesktop.tsx` pass `['all-accounts']` while H2 is shown)
- Create: `apps/mobile/src/features/contextHints/countedAccounts.ts`
- Modify: 11 locales — `contextHints.allAccountsRow` ("All accounts together — totals and comparison"), `contextHints.homeTotal` ("This account only."), `contextHints.homeTotalAction` ("See all accounts")
- Test: `__tests__/countedAccounts.test.ts`, `__tests__/homeTotalHint.test.ts`

**Interfaces:**
- Consumes: Task 2 (`selectHint`, `useContextHints`, `ContextHint`); Task 1 `otherAccountsActive`.
- Produces: `countedAccounts(accounts: {id; type; isArchived?}[], excluded: string[]): string[]` (visible, not excluded); `homeTotalHint(data: ContextHintsResponse | null, counted: number, accountId: string): HintCandidate | null` (needs `data` answered for `accountId`, `counted >= 2`, `otherAccountsActive`; subject = `accountId`).
- H1 row is a plain menu row (not a `ContextHint` card), always shown when `countedAccounts(...).length >= 2`, presses `router.push('/all-accounts')` and closes the menu; it marks the feature visited like `openForYou`.
- [ ] **Step 1: Failing tests:** `countedAccounts excludes archived trips and the exclusion list but keeps viewer accounts`; `homeTotalHint is null until the response for this account arrived`; `null with one counted account`; `null when no other account is active`; `subject is the account id`; `For you skips the all-accounts rule when it is suppressed`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx jest src/features src/components && npx tsc --noEmit -p apps/mobile` → PASS.
- [ ] **Step 5: Commit** `WIP hints: H1 and H2`.

### Task 4: H4 similar categories → merge

**Files:**
- Modify: `apps/mobile/src/components/settings/categories/CategoryMergeSheet.tsx` (optional `target?: Category | null` preselects the target; without it unchanged)
- Modify: `apps/mobile/src/components/settings/categories/CategoriesSettings.tsx` (slot `categoriesList` above the list)
- Modify: `apps/mobile/src/components/analytics/CategoryBreakdown.tsx` (phone) and `apps/mobile/src/components/analytics/desktop/BreakdownCard.tsx` (slot `categoryBreakdown`, shown only when both categories of the pair are on screen)
- Create: `apps/mobile/src/features/contextHints/similarCategoriesHint.ts`
- Modify: 11 locales — `contextHints.similarCategories` ("{{a}} and {{b}} look alike: {{merchants}} appear in both. Merge them?"), `contextHints.sameName` ("{{a}} and {{b}} look like the same category. Merge them?"), `contextHints.mergeAction` ("Merge")
- Test: `__tests__/similarCategoriesHint.test.ts`, `CategoryMergeSheet` target test

**Interfaces:**
- Consumes: Task 1 `SimilarCategoryPair`; Task 2 core.
- Produces: `similarCategoriesHints(pairs: SimilarCategoryPair[], live: Category[]): HintCandidate[]` (subject = sorted `sourceId|targetId`; pairs with a non-live member dropped — Review Focus 2). After a completed merge: dismiss the subject and call `invalidateContextHints()`.
- [ ] **Step 1: Failing tests:** `drops a pair whose category is no longer live`; `subject is order-independent`; `merge sheet preselects the given target and still allows changing it`; `merge sheet without target behaves as before`.
- [ ] **Step 2–4:** fail → implement → `npx jest` + `tsc` PASS.
- [ ] **Step 5: Commit** `WIP hints: H4 similar categories`.

### Task 5: H6 merchant variants and H7 move the rest

**Files:**
- Create: `apps/mobile/src/components/merchants/MerchantActionsHost.tsx` — mounts `MergeMerchantsModal` (via `useMerchantMerge`) and `ReapplyMerchantRuleModal` (via `useMerchantRuleReapply`) and exposes `openMerge(members, canonical)` / `openReapply(rule)` through a ref; `MerchantsSettings.tsx` keeps its own usage unchanged.
- Modify: `apps/mobile/src/components/expenses/ExpenseFilterBar.tsx` (phone) and `apps/mobile/src/components/expenses/desktop/FacetRail.tsx` (slot `merchantFilter`)
- Modify: `apps/mobile/src/components/expenses/detail/ExpenseDetailsCard.tsx` (slot `expenseDetail`, after a save that changed `categoryId`)
- Create: `apps/mobile/src/features/contextHints/merchantHints.ts`
- Modify: 11 locales — `contextHints.merchantVariants` ("{{names}} look like one shop"), `contextHints.merchantVariantsAction` ("Merge"), `contextHints.moveTheRest` ("Other {{merchant}} expenses are still under {{category}}. Move them too?"), `contextHints.moveTheRestAction` ("Move")
- Test: `__tests__/merchantHints.test.ts`

**Interfaces:**
- Consumes: `suggestMerchantGroups`, `merchantSuggestionStore` (`dismissed` fingerprints, `dismiss(fp)`), `useMerchantRulesStore` rules + `previewReapply(ruleId)`.
- Produces: `merchantVariantHint(groups: MerchantGroup[], picked: string[], dismissedFp: ReadonlySet<string>): HintCandidate | null` (subject = `fingerprint`; ✕ calls `merchantSuggestionStore.dismiss(fp)`, NOT the hint ledger); `moveTheRestHint(preview: MerchantRuleReapplyPreview | null): HintCandidate | null` (null when `preview` null or `totalCount === 0` — Review Focus 5; subject = `ruleId`).
- H7 flow: after the detail save changes `categoryId` and the expense has a merchant, look up the rule for `merchant.trim().toLowerCase()`; none → no hint; else `previewReapply` once, show the hint only when `totalCount > 0`; the action opens the re-apply modal with that preview.
- [ ] **Step 1: Failing tests:** `merchant variant hint only for a group containing a picked merchant`; `respects fingerprints dismissed in Settings`; `moveTheRest is null without a preview or with an empty one`; `subject is the rule id`.
- [ ] **Step 2–4:** fail → implement → `npx jest src && npx tsc --noEmit -p apps/mobile && npx eslint --quiet src app` PASS.
- [ ] **Step 5: Commit** `WIP hints: H6 and H7`.

### Task 6: Docs (controller)

- Wiki: `docs/wiki/features/context-hints.md` (new, template), linked from `docs/wiki/index.md`, `feature-catalog.md`, `merchants.md`, `home-screen.md`; one line at the end of `## Ingests` in `docs/wiki/log.md`.
- User docs: a short "Hints" part in `user_docs/<lang>/47-all-features.md`, 11 locales; `npm run generate:help`; `python docs/marketing/help/build_help.py`; `git add -f docs/marketing/help/site`.
- Issue `ABA-{N}`; squash the WIP commits into one `ABA-{N} Add context hints (wave 1)`.
