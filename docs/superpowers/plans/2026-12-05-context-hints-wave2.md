# Context Hints — Wave 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The remaining nine hints: H3 (second account's first transaction), H5 (same merchant in a similar category, at save), H8 (mirror expense/income pair → transfer), H9 (recurring charge → subscription), H10 (several currencies → rate alert), H11 (unused category), H12 (report scope), H13 (shared receipt → split), H14 (same filter again → saved view), phone and desktop web, on the wave-1 mechanism (ABA-927, commit `69b28194c`).

**Architecture:** `GET /insights/hints` gains three history detectors (recurring candidates and unused categories in the account part, mirror pairs in a new range-free user part) and two all-history activity facts. On the device, `contextHintStore` gains a session-only post-save queue drawn once in a new top slot on home and transactions; a pure `pickScreenSlot` enforces one hint per screen across a screen's slots; each hint is a pure decider module plus a thin hook, as in wave 1.

**Tech Stack:** NestJS 10 + Prisma 5 + Redis (`CacheService`); Expo 54 RN + web, Zustand + MMKV, i18next (11 locales), jest.

**Spec:** `docs/superpowers/specs/2026-12-05-context-hints-design.md` (approved; this plan is its Wave 2). Wave 1 as built: `docs/wiki/features/context-hints.md`, plan `docs/superpowers/plans/2026-12-05-context-hints-wave1.md`.

## Global Constraints

- No numbers about the user's own behaviour in any copy; names of their own categories, merchants, accounts, currencies and month names may appear. Every `contextHints.*` value in all 11 locales has no digit (`contextHintsCopy.test.ts`, unchanged, now covers the new keys).
- Every surface ships phone AND desktop web (≥1024). Where one component already serves both widths (`ExpenseDetailsCard`, `IncomeDetailsCard`, `CategoriesSettings`, `PlanSectionCard`, `SavedViewsBar`, `app/wallet/index.tsx`, `app/reports.tsx`) the slot goes in that one definition and `ContextHint` adapts itself (`useIsDesktopWeb`); otherwise both `DashboardMobile`/`DashboardDesktop` and `ExpensesMobile`/`ExpensesDesktop` get the slot.
- Suggest only: every hint opens an existing confirm flow or a screen; nothing changes without the user. H12's action only switches a screen-local scope.
- One hint per screen across all its slots (`pickScreenSlot`), no app-wide cap. ✕ dismisses `hintId:subject` forever; a completed action dismisses it too.
- Write hints (`write: true`): H5, H8, H9, H11, H13, H14 — hidden when `canEdit()` is false. Read hints: H3, H10, H12. Demo account, first-week card, anomaly alert, What's New session silence as in wave 1 (`isSilenced`).
- A hint is decided only from data loaded/answered for the CURRENT account; a failed or unsettled load shows nothing.
- A device hint is never decided from a server read issued after the user's own write (the H7 lesson): H3/H5 decide at save time from the session answer fetched BEFORE the save plus the store; H8/H13 touch the server only on tap or on a read unrelated to a pending write.
- Server hints (H5 via H4 pairs, H8, H9, H11) are silent when the current account has `encryptionTier >= 1`, checked before any cache read. H8 additionally requires `encryptionTier = 0` on BOTH accounts. H13 (device) is silent on `encryptionTier >= 1` (the split screen refuses it) via the cached `getAccountEncryptionTier`.
- Account set for cross-account facts = the all-accounts rule: memberships minus `exclude`, `encryptionTier < 2`, demo never counted; H8 narrows it to non-viewer memberships, not archived trips, tier 0.
- `/insights/hints`: `JwtAuthGuard + AccountContextGuard`, no tier guard, no LLM, TTL 600 s on every part. Account part key: `buildChatCacheKey('hints', accountId, version, currencyCode, '{"v":2}')`. Range user part key unchanged: `hints:user:{userId}:{accountId}:{from}:{to}:{excludeHash}`. New range-free user part key: `hints:user2:{userId}:{accountId}:{excludeHash}`.
- No runtime import of `@budget/shared-utils`/`@budget/shared-types` in `apps/api` (`import type` only). Insights may import the API-local `../import-bank/own-transfer-matcher.util` (`toCents`, `TRANSFER_PAIR_WINDOW_DAYS`).
- Thresholds: H8 same currency, `toCents` equal, `|date diff| <= 3` days, expense in A ≠ income in B, last 90 days; H9 three charges, consecutive gaps 25–35 days, each within ±5 % of the latest, latest within 40 days, last 120 days; H10 `walletSummary.length >= 2` and zero rate watches; H11 user-created, created > 6 months ago, no expense/income/split in 6 months, a same-type sibling has one; H12 counted accounts ≥ 2 and scope `thisAccount`; H13 ≥ 4 live line items, account type `shared` or `trip`, no receipt split; H14 snapshot `viewMatches` the previous visit's last applied filter, changed during this visit, not empty, no saved view matches.
- New mobile keys in all 11 locales (`en de es fr pl ru ua be nl pt br`) with real orthography; never pass `br` to `Intl` (use `getIntlLocale()`).
- Typography guard: a style setting `fontSize` sets a Montserrat family; no hardcoded white ink; a bottom-anchored `Modal` adds `insets.bottom`.
- Hint ids and `contextHints.*` keys are permanent once shipped.

## Review Focus

1. **Account-part cache shape change.** Wave 1 cached a bare `SimilarCategoryPair[]` under `argsJson '{}'`; wave 2 caches an object. Reading the old array as the new shape would crash or drop every hint for up to 600 s after deploy. Pinned by `context-hints.service.spec.ts › ignores a wave-1 array cached under the old key` (Task 1).
2. **H8 must never leave both a transfer and the rows, or neither.** A transfer that is only queued (offline) or rejected must delete nothing AND must not stay in the local outbox to be pushed later (that would double the money next to the untouched rows). Pinned by `mirrorTransfer.test.ts › a failed or offline transfer deletes nothing and rolls the local transfer back` (Task 4).
3. **Server hints lag writes that do not bump the chat version.** Tracking a subscription (H9) and adding an income to an "unused" category (H11) leave the cached answer stale for up to 600 s; the device must not re-offer what the user just did. Pinned by `recurringHints.test.ts › drops a candidate whose merchant now has a tracked subscription` (Task 6) and `unusedCategoryHint.test.ts › drops a category the store shows used within six months` (Task 7).
4. **H14 false fire.** The transactions tab stays mounted and keeps its filters, so on a new visit the state already equals the previous visit's filter without the user applying anything. Pinned by `savedFilterHint.test.ts › silent when the visit started with that filter and nothing was applied` (Task 7).
5. **Post-save queue leaks.** A hint queued for account A must never draw on B, and must not be consumed by a landing screen that is hidden under the pushed form (home under `/expense/new`). Pinned by `postSaveQueue.test.ts › drops an item queued for another account` and `› is claimed only by a focused landing screen` (Task 2).

---

### Task 1: Server detectors, facts and the DTO

**Files:**
- Modify: `packages/shared-types/src/dto/hints.ts`
- Modify: `apps/api/src/modules/insights/context-hints.util.ts`, `context-hints.util.spec.ts`
- Modify: `apps/api/src/modules/insights/context-hints.service.ts`, `context-hints.service.spec.ts`

**Interfaces:**
- Produces (shared-types, additive to `ContextHintsResponse`):
  ```ts
  export interface MirrorPairRow {
    id: string;               // server PK
    clientId: string | null;
    accountId: string;
    accountName: string;
    date: string;             // YYYY-MM-DD (UTC day of the row's date)
    description: string | null;
  }
  export interface MirrorPair { expense: MirrorPairRow; income: MirrorPairRow; amount: number; currencyCode: string }
  export interface RecurringCandidate {
    merchant: string;         // display spelling of the latest charge
    merchantKey: string;      // merchant.trim().toLowerCase()
    amount: number;           // latest charge
    currencyCode: string;
    expenseIds: string[];     // the three charges, oldest first
  }
  export interface UnusedCategory { categoryId: string; type: 'expense' | 'income'; lastUsedAt: string | null } // YYYY-MM-DD or null = never
  export interface ContextHintsResponse {
    accountId: string;
    similarCategories: SimilarCategoryPair[];
    otherAccountsActive: boolean;
    recurringCandidates: RecurringCandidate[];   // account part
    unusedCategories: UnusedCategory[];          // account part
    mirrorPairs: MirrorPair[];                   // user2 part; pairs with one row in the current account
    currentAccountHasTransactions: boolean;      // user2 part; all history
    otherAccountsHaveTransactions: boolean;      // user2 part; all history, counted accounts
  }
  ```
- Produces (api util, pure):
  - `findMirrorPairs(expenses: MirrorRowIn[], incomes: MirrorRowIn[], currentAccountId: string): MirrorPair[]` where `MirrorRowIn = { id; clientId: string | null; accountId; accountName; date: Date; amount: number; currencyCode; description: string | null }`.
  - `findRecurringCandidates(rows: { id: string; merchant: string; amount: number; currencyCode: string; date: Date }[], tracked: string[], now: Date): RecurringCandidate[]`.
  - `findUnusedCategories(categories: { id; type; isSystem: boolean; systemKey: string | null; parentId: string | null; createdAt: Date }[], lastUsed: Map<string, Date>, pinned: Set<string>, now: Date): UnusedCategory[]` — `lastUsed` holds the latest use per category over all history; `pinned` = ids referenced by an active budget allocation, an active `UserSubscription` or a merchant rule.
- `ContextHintsService.getHints` signature unchanged.

Rules:
- **Mirror pairs.** Accounts: caller's memberships with `role !== 'viewer'`, `encryptionTier = 0`, `tripStatus !== 'archived'`, not in `exclude`; the current account must be one of them, else `[]`. Rows: `isDeleted=false`, `isDebt=false`, `isSplitReceivable=false`, expenses `isPlanned=false`, incomes `isDebtRepayment=false` and `clientId` not starting with `transfer-income-`, `date >= now - 90 days`. Load incomes first, then expenses with `amount in` the incomes' amounts and `currencyCode in` their currencies (the `OwnTransferPairingService.loadCandidates` shape). An edge = expense and income in different accounts, same currency, `toCents` equal, day distance `<= TRANSFER_PAIR_WINDOW_DAYS`. **Uniqueness:** a row with more than one edge is dropped entirely (precision over recall). Keep pairs where exactly one row is in `currentAccountId`; newest first; at most 10.
- **Recurring candidates.** Account part, `encryptionTier >= 1` → `[]`. Rows: expenses with non-empty `merchant`, `isDeleted=false`, `isPlanned=false`, `isSplitReceivable=false`, `isRecurring=false`, `recurringId=null`, `date >= now - 120 days`. Group by `merchantKey + currencyCode`; take the last three by date; candidate when both gaps are 25–35 days (`MONTHLY_GAP_MIN`/`MAX` from `common/utils/cash-flow-dates.ts`), every amount within ±5 % of the latest, the latest within 40 days of `now`, and no active `UserSubscription` whose `name.trim().toLowerCase()` equals the key. Sorted by latest date desc; at most 10.
- **Unused categories.** Account part, `encryptionTier >= 1` → `[]`. Candidate: `isSystem=false`, `systemKey=null`, no live child category, `createdAt < now - 182 days`, not pinned, `lastUsed` absent or older than 182 days, and at least one other live category of the same type with a use in the last 182 days. Uses: live non-planned expenses (`categoryId`), live incomes, live `ExpenseCategorySplit` rows of live expenses (by the expense's date). Ordered by category name; at most 20.
- **Activity facts.** `currentAccountHasTransactions`: any live non-planned expense or live income in the current account. `otherAccountsHaveTransactions`: the same over counted other accounts (the `computeOtherActive` account filter, no date range).
- **Caching.** Account part = `{ similarCategories, recurringCandidates, unusedCategories }` under `buildChatCacheKey('hints', accountId, version, currencyCode, '{"v":2}')`; a cached value that is not a plain object with all three arrays is treated as a miss. Range user part unchanged. New user2 part = `{ mirrorPairs, currentAccountHasTransactions, otherAccountsHaveTransactions }` under `hints:user2:{userId}:{accountId}:{excludeHash}`. All TTL 600 s. Encryption checked before every cache read (a tier ≥ 1 current account returns `[]`/`[]`/`[]` for the account part and `[]` for `mirrorPairs`; the two facts are still computed — they read no names).

- [ ] **Step 1: Failing util tests** in `context-hints.util.spec.ts`:
  ```ts
  it('pairs an expense in A with an income in B of the same cents within three days', () => {
    const r = findMirrorPairs([exp('e1', 'A', '2026-11-10', 250.0, 'PLN')], [inc('i1', 'B', '2026-11-12', 250, 'PLN')], 'A');
    expect(r).toEqual([expect.objectContaining({ amount: 250, currencyCode: 'PLN', expense: expect.objectContaining({ id: 'e1' }), income: expect.objectContaining({ id: 'i1' }) })]);
  });
  it('does not pair four days apart, another currency, a cent off, or the same account', () => { /* each → [] */ });
  it('drops a row that has two counterparts', () => {
    expect(findMirrorPairs([exp('e1', 'A', '2026-11-10', 100, 'PLN')], [inc('i1', 'B', '2026-11-10', 100, 'PLN'), inc('i2', 'C', '2026-11-11', 100, 'PLN')], 'A')).toEqual([]);
  });
  it('keeps only pairs touching the current account', () => { /* pair B↔C with current 'A' → [] */ });
  it('suggests a merchant charged three months running within five percent', () => {
    const r = findRecurringCandidates(charges('Netflix', [['2026-09-03', 43], ['2026-10-03', 43], ['2026-11-03', 44.5]]), [], new Date('2026-11-20'));
    expect(r).toEqual([{ merchant: 'Netflix', merchantKey: 'netflix', amount: 44.5, currencyCode: 'PLN', expenseIds: ['x0', 'x1', 'x2'] }]);
  });
  it('rejects a six percent swing, a 40-day gap, a stale series and a tracked name', () => { /* 43→45.6; gap 40; latest 2026-10-01 with now 2026-11-20; tracked ['  NETFLIX '] → [] each */ });
  it('flags a user category unused for six months while a sibling is used', () => {
    expect(findUnusedCategories([cat('old'), cat('live')], new Map([['old', d('2026-03-01')], ['live', d('2026-11-01')]]), new Set(), d('2026-12-05')))
      .toEqual([{ categoryId: 'old', type: 'expense', lastUsedAt: '2026-03-01' }]);
  });
  it('never flags a system, pinned, parent, young or only-of-its-type category', () => { /* each → [] */ });
  ```
- [ ] **Step 2:** `cd apps/api && npx jest src/modules/insights/context-hints.util.spec.ts` → FAIL (functions not exported).
- [ ] **Step 3:** Implement the three pure functions in `context-hints.util.ts`.
- [ ] **Step 4: Failing service tests** (`context-hints.service.spec.ts`, mocked Prisma + `CacheService`):
  - `ignores a wave-1 array cached under the old key` — `cache.get` returns `[{ sourceId: 'a', targetId: 'b', reason: 'sameName', sharedMerchants: [] }]` for the `'{}'` key; assert `cache.get` was called with the `'{"v":2}'` key and the response has `recurringCandidates: []`, `unusedCategories: []` arrays (no throw). (Review Focus 1)
  - `a malformed cached account part is a miss` — cached `{ similarCategories: [] }` → recomputed.
  - `returns no mirror pairs, recurring or unused categories on an encrypted account, before any cache read`.
  - `mirror pairs skip viewer, excluded, archived and encrypted accounts`.
  - `currentAccountHasTransactions and otherAccountsHaveTransactions ignore planned expenses`.
  - `caches the range-free user part under hints:user2:{userId}:{accountId}:{excludeHash}`.
- [ ] **Step 5:** Implement in `ContextHintsService`: private `accountPart(accountId, currencyCode)` (replaces `similarCategories`), `userFacts(accountId, userId, exclude)`; `getHints` runs the three parts with `Promise.all` and spreads them.
- [ ] **Step 6:** `cd apps/api && npx jest src/modules/insights && npx tsc --noEmit -p .` → PASS.
- [ ] **Step 7: Commit** `WIP hints2: server detectors and facts`.

### Task 2: Mobile mechanism — ids, slots, post-save queue, top slots

**Files:**
- Modify: `apps/mobile/src/features/contextHints/hintTypes.ts`
- Create: `apps/mobile/src/features/contextHints/pickScreenSlot.ts`, `postSaveQueue.ts`, `usePostSaveHint.ts`
- Modify: `apps/mobile/src/stores/contextHintStore.ts` (session queue; `reset()` also clears it and the whole MMKV instance via `clearAll()`, so Task 7's filter memory goes on sign-out)
- Create: `apps/mobile/src/components/shared/PostSaveHintSlot.tsx`
- Modify: `apps/mobile/src/components/home/DashboardMobile.tsx`, `apps/mobile/src/components/home/desktop/DashboardDesktop.tsx`, `apps/mobile/src/components/expenses/ExpensesMobile.tsx`, `apps/mobile/src/components/expenses/desktop/ExpensesDesktop.tsx` (top slot)
- Modify: `apps/mobile/src/features/contextHints/useHomeTotalHint.ts` (option `suppressed?: boolean`), `apps/mobile/src/components/merchants/MerchantVariantHint.tsx` (prop `suppressed?: boolean`)
- Modify: `apps/mobile/src/stores/accountStore.ts` `switchAccount` → `useContextHintStore.getState().clearPostSave()` (belt and braces: `claimPostSave` already refuses another account's item)
- Test: `__tests__/postSaveQueue.test.ts`, `__tests__/pickScreenSlot.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type HintId = /* wave 1 */ | 'secondAccountFirst' | 'mergeAtSave' | 'mirrorTransfer' | 'trackSubscription'
    | 'rateAlert' | 'unusedCategory' | 'reportScope' | 'splitReceipt' | 'saveFilterView';
  export type HintSlot = /* wave 1 */ | 'homeTop' | 'transactionsTop' | 'walletTop' | 'walletCurrencies'
    | 'incomeDetail' | 'planSubscriptions' | 'categoryRow' | 'reportScope' | 'savedViews';
  // postSaveQueue.ts (pure)
  export type PostSaveHint =
    | { id: 'secondAccountFirst'; accountId: string; subject: string }
    | { id: 'mergeAtSave'; accountId: string; subject: string; pair: { sourceId: string; targetId: string }; merchant: string; otherCategoryId: string };
  export type Landing = 'home' | 'transactions';
  export function claimPostSave(q: PostSaveHint | null, currentAccountId: string | null, focused: boolean): PostSaveHint | null; // null when not focused or q.accountId !== current
  // contextHintStore additions (not persisted)
  postSave: PostSaveHint | null;
  queuePostSave(h: PostSaveHint): void;     // replaces any queued item
  takePostSave(currentAccountId: string | null, focused: boolean): PostSaveHint | null; // removes it when claimed
  clearPostSave(): void;
  // pickScreenSlot.ts (pure)
  export function pickScreenSlot(order: readonly HintSlot[], shown: Partial<Record<HintSlot, boolean>>): HintSlot | null; // first slot in order with shown[slot] true
  // usePostSaveHint.ts
  export function usePostSaveHint(landing: Landing, screen: { firstWeekVisible?: boolean; anomalyVisible?: boolean }): {
    view: { text: string; actionLabel: string; onAction(): void; onDismiss(): void } | null;
    mergeSheet: SimilarCategoriesMergeSheetProps;  // H5 opens CategoryMergeSheet (source + target)
    offersAllAccounts: boolean;                    // H3 visible → For you suppresses 'all-accounts'
  };
  // PostSaveHintSlot.tsx
  export function PostSaveHintSlot(props: { landing: Landing; screen?: {...}; onShown?(shown: boolean, offersAllAccounts: boolean): void }): JSX.Element | null;
  ```
- Claim rule: `usePostSaveHint` claims inside `useFocusEffect` (from `expo-router`, as `app/expense/split.tsx` uses it) into component state; the claimed item stays drawn while the screen stays focused and is dropped on blur, on ✕, on a completed action, and on an account change. Silenced (first-week, anomaly, What's New, demo, `canEdit` for H5) = not claimed; the item stays queued until the session ends (`reset`) or another save replaces it.
- Screen order (one per screen): home `['homeTop', 'homeTotal']`; transactions `['transactionsTop', 'savedViews', 'merchantFilter']` (H14 above H6: its state already lives at screen level, so H6's hook stays where it is). The home dashboards pass `suppressed` to `useHomeTotalHint` and add `'all-accounts'` to "For you"'s `suppressedFeatureIds` while `offersAllAccounts`.
- [ ] **Step 1: Failing tests:**
  ```ts
  it('drops an item queued for another account', () => {
    expect(claimPostSave({ id: 'secondAccountFirst', accountId: 'A', subject: 'A' }, 'B', true)).toBeNull();
  });
  it('is claimed only by a focused landing screen', () => {
    const q = { id: 'secondAccountFirst', accountId: 'A', subject: 'A' } as const;
    expect(claimPostSave(q, 'A', false)).toBeNull();
    expect(claimPostSave(q, 'A', true)).toEqual(q);
  });
  it('store: a second queue replaces the first; take removes it; reset clears it', () => { /* … */ });
  it('pickScreenSlot returns the first shown slot in order', () => {
    expect(pickScreenSlot(['transactionsTop', 'savedViews', 'merchantFilter'], { savedViews: true, merchantFilter: true })).toBe('savedViews');
    expect(pickScreenSlot(['homeTop', 'homeTotal'], {})).toBeNull();
  });
  ```
- [ ] **Step 2:** `cd apps/mobile && npx jest src/features/contextHints src/stores` → FAIL.
- [ ] **Step 3:** Implement; `PostSaveHintSlot` renders `ContextHint` (card) and mounts `CategoryMergeSheet` from `mergeSheet`. Text and actions arrive in Task 3 — until then `usePostSaveHint` returns `view: null` for unknown ids.
- [ ] **Step 4:** `npx jest src/features/contextHints src/stores && npx tsc --noEmit -p apps/mobile` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: post-save queue and top slots`.

### Task 3: H3 second account's first transaction, H5 merge at save

**Files:**
- Create: `apps/mobile/src/features/contextHints/postSaveHints.ts` (pure deciders), `queuePostSaveHints.ts` (the one call the save paths make)
- Modify: `apps/mobile/src/features/contextHints/usePostSaveHint.ts` (text + actions for both ids)
- Modify (one `queuePostSaveHints(...)` after a successful save, never awaited, never throws): `src/components/expenses/create/ExpenseCreateForm.tsx`, `src/components/voice/VoiceExpenseView.tsx`, `src/hooks/useReceiptSave.ts`, `src/components/income/create/IncomeCreateForm.tsx`, `app/income/receipt.tsx`, `app/income/voice.tsx`. NOT `notificationCapture/captureService.ts`, imports, group expenses or the detail screen's copy/repeat.
- Modify: 11 locales — `contextHints.secondAccountFirst` ("You now keep money in more than one account — see them side by side"), `contextHints.mergeAtSave` ("{{merchant}} is also under {{category}}. Merge the two categories?"). Actions reuse `homeTotalAction` and `mergeAction`.
- Test: `__tests__/postSaveHints.test.ts`

**Interfaces:**
- Consumes: Task 1 `currentAccountHasTransactions`, `otherAccountsHaveTransactions`, `similarCategories`; Task 2 queue; wave 1 `selectContextHints`, `countedAccounts`, `liveSimilarPairs`.
- Produces:
  ```ts
  export interface SavedTx { kind: 'expense' | 'income'; accountId: string; id: string; merchant?: string | null; categoryId?: string | null }
  export function secondAccountFirstHint(saved: SavedTx, answer: ContextHintsResponse | null, counted: number, alreadyQueued: ReadonlySet<string>): PostSaveHint | null;
  // answer stamped with saved.accountId, counted >= 2, currentAccountHasTransactions === false, otherAccountsHaveTransactions === true, accountId not in alreadyQueued; subject = accountId
  export function mergeAtSaveHint(saved: SavedTx, answer: ContextHintsResponse | null, live: Category[], expenses: Expense[]): PostSaveHint | null;
  // expense with a merchant; saved.categoryId is one side of a live pair; another expense (not saved.id by id/serverId/clientId) with the same merchant key sits in the other side, OR the key is in pair.sharedMerchants (normalized); subject = similarPairSubject(sourceId, targetId)
  export function queuePostSaveHints(saved: SavedTx): void; // reads the session answer and stores NOW (no fetch); H3 before H5
  ```
- H3 is "once": a module-level session set `alreadyQueued` (cleared by `resetContextHintsSession`), and the subject is written to the ledger when it is **drawn** (not only on ✕/act) — so a 600 s-stale cached `currentAccountHasTransactions: false` in the next session cannot show it twice. Action = `openHomeTotalHint`'s deps pattern with id `secondAccountFirst` (dismiss, mark `all-accounts` visited, push `/all-accounts`).
- H5 action opens `CategoryMergeSheet` with source and target from the pair; on `onMerged` dismiss `mergeAtSave:subject` AND `similarCategories:subject`, then `invalidateContextHints()`.
- [ ] **Step 1: Failing tests:**
  ```ts
  it('H3 needs the answer for the saved account, two counted accounts, an empty current account and an active other one', () => {
    const a = answer({ accountId: 'B', currentAccountHasTransactions: false, otherAccountsHaveTransactions: true });
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 2, new Set())).toEqual({ id: 'secondAccountFirst', accountId: 'B', subject: 'B' });
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 1, new Set())).toBeNull();
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), { ...a, currentAccountHasTransactions: true }, 2, new Set())).toBeNull();
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), null, 2, new Set())).toBeNull();
    expect(secondAccountFirstHint(tx({ accountId: 'B' }), a, 2, new Set(['B']))).toBeNull();
  });
  it('H5 fires when the merchant sits in the other category of a live pair', () => { /* saved Lidl in 'food'; store has Lidl in 'groceries'; pair food|groceries → subject 'food|groceries', otherCategoryId 'groceries' */ });
  it('H5 does not count the saved expense itself (by clientId)', () => { /* only match is the saved row under clientId → null */ });
  it('H5 is null on an income, without a merchant, or with no live pair', () => {});
  it('H5 is null when the answer carries no pairs (encrypted account)', () => {});
  ```
- [ ] **Step 2:** `npx jest src/features/contextHints/__tests__/postSaveHints.test.ts` → FAIL.
- [ ] **Step 3:** Implement deciders, `queuePostSaveHints`, the six call sites, the hook's text/actions, locales.
- [ ] **Step 4:** `npx jest src/features/contextHints && npx tsc --noEmit -p apps/mobile && npx eslint --quiet src app` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: H3 and H5`.

### Task 4: H8 mirror pair → transfer

**Files:**
- Create: `apps/mobile/src/features/contextHints/mirrorTransfer.ts` (pure: candidates, the action sequence with injected deps), `useMirrorTransferHint.ts`
- Create: `apps/mobile/src/components/contextHints/MirrorTransferSheet.tsx` (phone: bottom sheet `Modal` with `insets.bottom`; desktop: centred dialog per `docs/contracts/desktop-web-design-language.md`, raw `<div>` scrim like `TransferDialog`)
- Create: `apps/mobile/src/features/contextHints/useExpenseDetailHint.ts` (the detail screen's one-per-screen arbiter: H7 > H8 > H13 > H9; Tasks 6 add H13/H9)
- Modify: `apps/mobile/src/stores/accountTransferActions.ts` + `walletStore.ts` (new `addTransferAwaited`), `apps/mobile/src/services/expenses.api.ts`, `incomes.api.ts` (`deleteExpense(id, options?: { accountId?: string })`, `deleteIncome(id, options?)` pin `X-Account-Id` like `children.api.ts`)
- Modify: `apps/mobile/src/components/expenses/detail/ExpenseDetailsCard.tsx` (the existing H7 slot becomes the arbiter's slot), `apps/mobile/src/components/income/detail/IncomeDetailsCard.tsx` (slot `incomeDetail`) — both already serve phone routes and the desktop `ExpenseDialog`
- Modify: `apps/mobile/app/wallet/index.tsx` (slot `walletTop` above the balance cards; Task 5 adds `walletCurrencies`)
- Modify: `apps/mobile/app/wallet/transfer.tsx`, `apps/mobile/src/components/wallet/TransferCreateView.tsx`, `apps/mobile/src/hooks/useTransferForm.ts` (optional prefill + mirror replace)
- Modify: 11 locales — `mirrorToAccount` ("This looks like money moved to {{account}}, not spending"), `mirrorFromAccount` ("This looks like money moved from {{account}}, not income"), `mirrorAction` ("Record as a transfer"), `mirrorSheetTitle` ("Record as a transfer?"), `mirrorSheetBody` ("These two entries will be replaced by one transfer between your accounts."), `mirrorSheetEdit` ("Edit before saving"), `mirrorFailed` ("The transfer could not be recorded. Nothing was changed."), `mirrorPartial` ("The transfer is recorded, but the entry in {{account}} is still there. Delete it there."), `mirrorReplacesNote` ("The two entries will be replaced by this transfer.")
- Test: `__tests__/mirrorTransfer.test.ts`, `src/stores/__tests__/addTransferAwaited.test.ts`

**Interfaces:**
- Consumes: Task 1 `MirrorPair`; wave 1 `useContextHints`, `selectHint`.
- Produces:
  ```ts
  export function mirrorPairsFor(data: ContextHintsResponse | null, accountId: string | null): MirrorPair[]; // stamped answer only, ?? []
  export function mirrorSubject(p: MirrorPair): string;                  // `${p.expense.id}|${p.income.id}`
  export function rowMatches(row: MirrorPairRow, local: { id: string; serverId?: string | null; clientId?: string | null }): boolean; // id | serverId | clientId
  export function mirrorHintFor(pairs: MirrorPair[], local: {...} | null, kind: 'expense' | 'income'): MirrorPair | null; // detail: the pair whose row of `kind` is this row
  // walletStore
  addTransferAwaited(data: AddTransferInput): Promise<{ status: 'saved' | 'failed' }>;
  // 'failed' on ANY non-acceptance (offline or 4xx): the local row is removed from state and soft-deleted in SQLite, so syncPendingTransfers never pushes it
  // action (pure, deps injected)
  export async function recordMirrorAsTransfer(p: MirrorPair, currentAccountId: string, t: TransferValues, deps: {
    addTransferAwaited(d: AddTransferInput): Promise<{ status: 'saved' | 'failed' }>;
    deleteLocalRow(kind: 'expense' | 'income', row: MirrorPairRow): void;               // store delete path (SQLite + ABA-749 retry)
    deleteRemoteRow(kind: 'expense' | 'income', row: MirrorPairRow): Promise<void>;     // api.delete*(id, { accountId: row.accountId })
  }): Promise<'done' | 'failed' | 'partial'>;
  // TransferValues defaults from the pair: from = expense.accountId, to = income.accountId, both currencies = pair.currencyCode, amounts = pair.amount, rate 1, date = expense date, countAsIncome false
  // useTransferForm option: prefill?: { fromAccountId; toAccountId; amount: string; currencyCode: Currency; date: string; mirrorExpenseId?: string; mirrorIncomeId?: string }
  ```
- Order (spec Settled): `addTransferAwaited` → only on `saved`, delete the OTHER account's row (`deleteRemoteRow`, awaited) → delete the current account's row (`deleteLocalRow`). `failed` = nothing deleted, alert `mirrorFailed`. Remote delete throws = `partial`, alert `mirrorPartial` with the other account's name (no retry, no rollback of the transfer — the user can delete it). On `done`: dismiss `mirrorTransfer:subject`, `invalidateContextHints()`, `loadWallet()`.
- "Edit before saving" pushes `/wallet/transfer` with the prefill params; with `mirrorExpenseId`+`mirrorIncomeId` present, `handleSubmit` runs `recordMirrorAsTransfer` with the form's values instead of `addTransfer`, and the form shows `mirrorReplacesNote`. Without those params the form is unchanged (prefill only).
- Placement: expense detail — the pair whose `expense` matches (copy `mirrorToAccount`, income's account name); income detail — the pair whose `income` matches (`mirrorFromAccount`, expense's account name); wallet — the first pair, the copy by which side is in the current account. Write hint.
- [ ] **Step 1: Failing tests:**
  ```ts
  it('creates the transfer first, then deletes the other account row, then the current one', async () => {
    const calls: string[] = [];
    const r = await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'saved' }));
    expect(r).toBe('done');
    expect(calls).toEqual(['transfer', 'remote:income:i1', 'local:expense:e1']);
  });
  it('a failed or offline transfer deletes nothing and rolls the local transfer back', async () => {
    const calls: string[] = [];
    expect(await recordMirrorAsTransfer(pair, 'A', values, deps(calls, { transfer: 'failed' }))).toBe('failed');
    expect(calls).toEqual(['transfer']);
  }); // + addTransferAwaited.test: api rejects with no status → state.transfers lacks the id, softDeleteTransfer called, status 'failed'
  it('a failed remote delete is partial and keeps the current row', async () => { /* calls ['transfer','remote:income:i1'] → 'partial' */ });
  it('matches a detail row by server id or clientId', () => {});
  it('ignores an answer stamped for another account', () => {});
  it('expense detail arbiter prefers H7 over H8', () => {});
  ```
- [ ] **Step 2:** `npx jest src/features/contextHints src/stores` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npx jest src/features src/stores && npx tsc --noEmit -p apps/mobile && npx eslint --quiet src app` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: H8 mirror pair to transfer`.

### Task 5: H10 currencies → rate alert, H12 report scope

**Files:**
- Create: `apps/mobile/src/features/contextHints/deviceHints.ts` (pure H10 + H12), `useWalletHint.ts`, `useReportScopeHint.ts`
- Modify: `apps/mobile/src/stores/exchangeRateWatchStore.ts` (`loadedForUserId: string | null`, set on success only, cleared on sign-out)
- Modify: `apps/mobile/app/wallet/index.tsx` (slot `walletCurrencies` under the currency cards; wallet order `['walletTop', 'walletCurrencies']`; calls `loadWatches()` once per mount when `walletSummary.length >= 2`)
- Modify: `apps/mobile/app/reports.tsx` (slot `reportScope` under `ReportScopePicker`)
- Modify: 11 locales — `rateAlert` ("Holding {{first}} and {{second}}? Get told when the rate hits your number"), `rateAlertAction` ("Set an alert"), `reportScope` ("This report can cover all your accounts"), `reportScopeAction` ("Use all accounts")
- Test: `__tests__/deviceHints.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function rateAlertHint(i: { walletCurrencies: string[]; walletReady: boolean; watchesLoaded: boolean; watchCount: number }): HintCandidate | null;
  // walletReady (native localLoadedAccountId === current; web lastPullAccountId === current && lastPullAt !== null), watchesLoaded (loadedForUserId === user id), >= 2 currencies, watchCount === 0;
  // subject = sorted currency codes joined by ','; write: false; slot 'walletCurrencies'
  export function rateAlertCurrencies(walletCurrencies: string[]): [string, string]; // the first two in walletSummary order
  export function reportScopeHint(i: { counted: number; scope: ReportScope; accountId: string | null }): HintCandidate | null;
  // counted >= 2 && scope === 'thisAccount'; subject = accountId; write: false; slot 'reportScope'
  ```
- H10 action: `router.push('/wallet/rate-alerts')`; retires on its own once a watch exists (watch count > 0). H12 action: `setScope('allAccounts')` and dismiss `reportScope:accountId` (completed). Both read hints: shown to viewers.
- [ ] **Step 1: Failing tests:**
  ```ts
  it('H10 needs two wallet currencies, a settled wallet and watch load, and no watch', () => {
    const base = { walletCurrencies: ['PLN', 'EUR'], walletReady: true, watchesLoaded: true, watchCount: 0 };
    expect(rateAlertHint(base)?.subject).toBe('EUR,PLN');
    expect(rateAlertHint({ ...base, walletCurrencies: ['PLN'] })).toBeNull();
    expect(rateAlertHint({ ...base, watchesLoaded: false })).toBeNull();
    expect(rateAlertHint({ ...base, walletReady: false })).toBeNull();
    expect(rateAlertHint({ ...base, watchCount: 1 })).toBeNull();
  });
  it('H12 only for this-account scope with two counted accounts', () => {
    expect(reportScopeHint({ counted: 2, scope: 'thisAccount', accountId: 'A' })).toEqual({ id: 'reportScope', slot: 'reportScope', subject: 'A', write: false });
    expect(reportScopeHint({ counted: 2, scope: 'allAccounts', accountId: 'A' })).toBeNull();
    expect(reportScopeHint({ counted: 1, scope: 'thisAccount', accountId: 'A' })).toBeNull();
  });
  it('the wallet shows H8 instead of H10 when both qualify', () => { /* pickScreenSlot(['walletTop','walletCurrencies'], {walletTop:true, walletCurrencies:true}) === 'walletTop' */ });
  ```
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx jest src/features src/stores && npx tsc --noEmit -p apps/mobile` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: H10 and H12`.

### Task 6: H9 recurring → subscription, H13 shared receipt → split

**Files:**
- Create: `apps/mobile/src/features/contextHints/recurringHints.ts`, `splitReceiptHint.ts`
- Modify: `apps/mobile/src/features/contextHints/useExpenseDetailHint.ts` (add H13 then H9 after H8)
- Modify: `apps/mobile/src/components/plan/PlanSection.tsx` (optional `hint?: ReactNode`, drawn after the body in the `ready` and `empty` states only), `apps/mobile/src/components/plan/PlanSectionCard.tsx` (passes H9's hint for `subscriptions`; serves `PlanMobile` and `PlanDesktop`)
- Modify: `apps/mobile/app/subscriptions/new.tsx` (optional `currencyCode` param, accepted only when in the supported currency list; default stays `user.currencyCode`)
- Modify: 11 locales — `trackSubscription` ("{{merchant}} repeats every month. Track its renewals?"), `trackSubscriptionAction` ("Track"), `splitReceipt` ("Bought for several people? Split it by item"), `splitReceiptAction` ("Split")
- Test: `__tests__/recurringHints.test.ts`, `__tests__/splitReceiptHint.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function liveRecurringCandidates(data: ContextHintsResponse | null, accountId: string | null, tracked: UserSubscription[]): RecurringCandidate[];
  // stamped answer only; drops a candidate whose merchantKey equals a tracked (isActive) subscription name.trim().toLowerCase()
  export function recurringHintForExpense(c: RecurringCandidate[], e: Expense): RecurringCandidate | null; // same merchant key and currency
  export function subscriptionNewParams(c: RecurringCandidate): { name: string; amount: string; detectedFrom: string; currencyCode: string };
  // amount = c.amount.toFixed(2), detectedFrom = c.merchant; subject = c.merchantKey; write: true
  export function splitReceiptHint(i: {
    expense: Expense; accountType: AccountType | undefined; liveItemCount: number | null; // null = items not loaded for this expense
    encryptionTier: number | null; splitState: 'none' | 'exists' | 'unknown';
  }): HintCandidate | null;
  // (source === 'ocr' || !!receiptUrl), !isSplitReceivable, not mirror-owned (isMirrorOwnedRow), accountType 'shared'|'trip', liveItemCount >= 4,
  // encryptionTier === 0, splitState === 'none'; subject = expense id; slot 'expenseDetail'; write: true
  ```
- H13's split state comes from `api.getSplit(expenseId)` called directly (404 → `'none'`, 200 → `'exists'`, anything else → `'unknown'`), once per detail mount and only after every other condition holds — never through `receiptSplitStore`, whose single slot the split screen owns. Action: `router.push({ pathname: '/expense/split', params: { expenseId: expense.id } })`; retires when a later check finds the split.
- H9 action: `router.push({ pathname: '/subscriptions/new', params: subscriptionNewParams(c) })`; retires when the tracked list gains the name (no ledger write needed). Plan shows the first live candidate.
- [ ] **Step 1: Failing tests:**
  ```ts
  it('drops a candidate whose merchant now has a tracked subscription', () => {
    expect(liveRecurringCandidates(answer({ recurringCandidates: [netflix] }), 'A', [sub({ name: ' Netflix ', isActive: true })])).toEqual([]);
  }); // Review Focus 3
  it('prefills the charge currency, not the display currency', () => {
    expect(subscriptionNewParams({ ...netflix, amount: 43, currencyCode: 'EUR' })).toEqual({ name: 'Netflix', amount: '43.00', detectedFrom: 'Netflix', currencyCode: 'EUR' });
  });
  it('H13 needs a shared or trip account, four live items, no split and a plain account', () => {
    const ok = { expense: receiptExpense, accountType: 'shared', liveItemCount: 4, encryptionTier: 0, splitState: 'none' } as const;
    expect(splitReceiptHint(ok)?.subject).toBe(receiptExpense.id);
    expect(splitReceiptHint({ ...ok, liveItemCount: 3 })).toBeNull();
    expect(splitReceiptHint({ ...ok, accountType: 'personal' })).toBeNull();
    expect(splitReceiptHint({ ...ok, splitState: 'unknown' })).toBeNull();
    expect(splitReceiptHint({ ...ok, encryptionTier: 1 })).toBeNull();
    expect(splitReceiptHint({ ...ok, liveItemCount: null })).toBeNull();
  });
  it('the detail arbiter order is H7, H8, H13, H9', () => {});
  ```
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx jest src/features src/components && npx tsc --noEmit -p apps/mobile` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: H9 and H13`.

### Task 7: H11 unused category, H14 same filter → saved view

**Files:**
- Create: `apps/mobile/src/features/contextHints/unusedCategoryHint.ts`, `savedFilterHint.ts`, `useSavedFilterHint.ts`
- Modify: `apps/mobile/src/components/settings/categories/CategoriesSettings.tsx` (row caption `categoryRow` under the first candidate row in list order; screen order `['categoriesList', 'categoryRow']`; the existing source-only `CategoryMergeSheet` gets `onMerged` → dismiss `unusedCategory:categoryId` + `invalidateContextHints()`)
- Modify: `apps/mobile/src/components/expenses/SavedViewsBar.tsx` (slot `savedViews` under the chips; action = enter the existing inline save mode; on `saveView` → `'ok'` dismiss the subject), `ExpensesMobile.tsx` / `ExpensesDesktop.tsx` (pass `suppressed` and the visit memory; both already render `SavedViewsBar`)
- Modify: 11 locales — `unusedCategoryExpense` ("No expenses here since {{month}}. Merge it into another?"), `unusedCategoryIncome` ("No income here since {{month}}. Merge it into another?"), `unusedCategoryLong` ("Nothing has been recorded here for a long time. Merge it into another?"), `saveFilterView` ("Keep this filter as a view"), `saveFilterViewAction` ("Save view"). H11's action reuses `mergeAction`.
- Test: `__tests__/unusedCategoryHint.test.ts`, `__tests__/savedFilterHint.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function liveUnusedCategories(data: ContextHintsResponse | null, accountId: string | null, live: Category[],
    recentUse: ReadonlySet<string>): { category: Category; lastUsedAt: string | null }[];
  // stamped answer; category still live (id or clientId); drops ids in recentUse = category ids of store expenses/incomes/splits dated within 182 days
  export function unusedCategoryText(u: { category: Category; lastUsedAt: string | null }, now: Date, t: Translate, monthName: (d: Date) => string): string;
  // lastUsedAt within 365 days → unusedCategoryExpense/Income with the long month name (Intl via getIntlLocale()); else unusedCategoryLong
  // subject = category id; write: true; slot 'categoryRow'
  export function savedFilterHint(i: {
    current: ScreenFilterState; previousVisit: SavedViewSnapshot | null; changedThisVisit: boolean;
    views: SavedView[]; isPro: boolean;
  }): HintCandidate | null;
  // !isEmptyView(captureView(current)), changedThisVisit, previousVisit !== null, viewMatches({ ...previousVisit, id: '', name: '', createdAt: '' }, current),
  // no view matches current, (isPro || views.length < SAVED_VIEW_FREE_LIMIT); subject = canonical JSON of captureView(current) with sorted ids/merchants and lower-case query; write: true
  // useSavedFilterHint: MMKV (context-hints instance) key `lastFilter:{userId}:{accountId}`; on focus read it into `previousVisit` and set changedThisVisit=false;
  // every later change of the snapshot sets changedThisVisit=true and writes it when non-empty
  ```
- [ ] **Step 1: Failing tests:**
  ```ts
  it('drops a category the store shows used within six months', () => {
    expect(liveUnusedCategories(answer({ unusedCategories: [{ categoryId: 'c1', type: 'income', lastUsedAt: null }] }), 'A', [cat('c1')], new Set(['c1']))).toEqual([]);
  }); // Review Focus 3
  it('names the month only within a year, otherwise the long variant', () => {
    expect(unusedCategoryText(u('2026-05-10'), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryExpense:May');
    expect(unusedCategoryText(u('2025-05-10'), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryLong');
    expect(unusedCategoryText(u(null), new Date('2026-12-05'), t, () => 'May')).toBe('unusedCategoryLong');
  });
  it('silent when the visit started with that filter and nothing was applied', () => {
    expect(savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: false, views: [], isPro: true })).toBeNull();
  }); // Review Focus 4
  it('fires when the user re-applies the previous visit filter', () => {
    expect(savedFilterHint({ current: food, previousVisit: captureView(food), changedThisVisit: true, views: [], isPro: true })?.id).toBe('saveFilterView');
  });
  it('silent for an empty filter, an existing matching view, or a free user at the limit', () => {});
  ```
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx jest src && npx tsc --noEmit -p apps/mobile && npx eslint --quiet src app` → PASS.
- [ ] **Step 5: Commit** `WIP hints2: H11 and H14`.

### Task 8: Docs (controller)

- Wiki: update `docs/wiki/features/context-hints.md` — the table gains H3, H5, H8–H14 (wave 2 built), entry points (new modules, `MirrorTransferSheet`, `PostSaveHintSlot`, `addTransferAwaited`), key concepts (post-save queue, screen orders, the three server detectors, the user2 cache part and the `'{"v":2}'` account key), invariants (H8 order; queue never crosses accounts; H14 "changed this visit"; device filters against write-lag), known gaps (H8 `partial` has no retry; H10 currencies naming is the first two). Link it from `docs/wiki/features/wallet-currencies.md`, `account-transfers.md`, `subscription-manager.md`, `exchange-rate-alerts.md`, `receipt-split.md`, `report-periods.md`, `category-merge.md`. One line at the end of `## Ingests` in `docs/wiki/log.md`.
- User docs: extend the "Hints" section of `user_docs/<lang>/47-all-features.md` in 11 locales (`en de es fr pl ru ua be nl pt br`) with the new examples (a second account, a shop in two similar categories, money moved between your accounts, a repeating charge, several currencies, an unused category, report scope, splitting a shared receipt, a filter used again). Then `npm run generate:help`, `python docs/marketing/help/build_help.py`, `git add -f docs/marketing/help/site`.
- Issue **ABA-928**; squash the `WIP hints2:` commits into one `ABA-928 Add context hints (wave 2)`.
