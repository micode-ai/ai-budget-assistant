# Feature Catalog and Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An "All features" catalog with search over features, settings and help, reachable from every tab header, a home quick action, and Ctrl+K on desktop; tiles carry word statuses (You use this / Not tried yet / New / Pro), never counts.

**Architecture:** Pure modules under `src/features/catalog/` (registry, conditions, text normalisation, search, status) carry all logic and tests; a small MMKV-backed store keeps a first-visit set fed by one root hook; UI is a thin route over `src/components/catalog/` with component-level `.web.tsx` splits; desktop adds a top-bar field and a command palette.

**Tech Stack:** Expo 54 / React Native / expo-router, Zustand, react-native-mmkv, i18next (11 locales), Jest.

**Spec:** `docs/superpowers/specs/2026-12-04-feature-catalog-design.md` (binding; read it first — the feature list per group and all product decisions live there).

## Global Constraints

- No counter or number derived from user behaviour anywhere in the UI or in stored usage data (the ledger stores a set of ids with a first-visit date, never a count).
- Statuses: `used` → "You use this", else "Not tried yet"; extra badge "New" when `since` ≤ 60 days ago; extra badge "Pro" when `tier: 'pro'` and the user is free. Constant `NEW_BADGE_DAYS = 60`.
- Every visible string and keyword list in all 11 locales `en de es fr pl ru ua be nl pt br` (pt European, br Brazilian; keywords are native synonyms, not translations of English). Use the `i18n-add-strings` skill.
- Search folds case and diacritics (NFD + strip combining marks, `ł→l`, `ё→е`); Ukrainian/Belarusian `і ї ў є ґ` are NOT folded.
- Conditions hide a feature from tiles AND search: `canEdit`, `sharedAccount`, `investmentAccount`, `multipleAccounts`, `android`, `{flag}` (flag hidden until its probe answers available, offline included).
- Ctrl/Cmd+K opens the palette everywhere on desktop web, including inside text fields; Transactions' own `mod+k` is removed (its `/` stays).
- "Ask the assistant" → AI Chat, new conversation, query prefilled, not sent.
- Quick action `all_features` visible by default, appended last, excluded from the desktop rail.
- Typography/contrast/shared-primitive rules from CLAUDE.md; new phone screen has a header with back; platform splits are component-level `.web.tsx`; `src/` never imports `app/`.
- Unrelated dirty files exist in the repo (`docs/product-ideas/*`, `docs/tech-debt/*`, `apps/api/dist/*`, `.claude/*`): stage by explicit path only. Step commits are titled `WIP feature catalog: <task>`; squashed into one ABA commit at the end. Never push.

## Review Focus

1. A viewer, or a personal account, opening the catalog or searching must not see write flows / shared-account features → condition tests in Task 1, applied to search in Task 2.
2. Visit matching must use the route NAME shape `getCurrentRoute().name` returns (e.g. `installments/[id]`, and whatever a tab like budgets reports) → test with real names in Task 3; implementer verifies the tab names at runtime in Task 6.
3. A Polish/Russian query typed without diacritics (`raty`, `zakupy`, `рассрочка`/`расрочка` prefix) finds the feature → Task 2 tests.
4. Ctrl+K inside a focused text field on the Transactions screen opens the palette and nothing else fires → Task 5 manual check + removal of the old binding.
5. An existing user after upgrade sees "You use this" on features whose data exists (expenses, budgets…) → probe tests in Task 3.

---

### Task 1: Registry, conditions and catalog strings

**Files:**
- Create: `apps/mobile/src/features/catalog/featureRegistry.ts`, `apps/mobile/src/features/catalog/featureConditions.ts`
- Modify: `apps/mobile/src/i18n/locales/{en,de,es,fr,pl,ru,ua,be,nl,pt,br}.ts`
- Test: `apps/mobile/src/features/catalog/__tests__/featureRegistry.test.ts`, `featureConditions.test.ts`

**Interfaces — Produces:**
```ts
export const FEATURE_GROUPS = ['capture','plan','money','insights','prices','together'] as const;
export type FeatureGroup = (typeof FEATURE_GROUPS)[number];
export type UsageProbe = 'expenses' | 'receiptExpenses' | 'voiceExpenses' | 'incomes' | 'budgets' | 'goals'
  | 'debts' | 'installments' | 'trackedSubscriptions' | 'shoppingItems' | 'walletBalances' | 'groups' | 'importBatches';
export type FeatureCondition = 'canEdit' | 'sharedAccount' | 'investmentAccount' | 'multipleAccounts' | 'android'
  | { flag: 'inboundMail' | 'publicApi' };
export interface FeatureEntry { id: string; group: FeatureGroup; icon: string; route: string;
  visitRoutes?: string[]; usedWhen?: UsageProbe; tier?: 'pro'; since?: string; when?: FeatureCondition[]; }
export const FEATURE_REGISTRY: readonly FeatureEntry[];
export const featureTitleKey = (id: string) => `featureCatalog.items.${id}.title`;   // + Description/Keywords
// featureConditions.ts
export interface FeatureContext { canEdit: boolean; accountType: 'personal'|'business'|'shared'|'investment'|'trip';
  accountCount: number; platform: 'ios'|'android'|'web'; flags: { inboundMail?: boolean; publicApi?: boolean }; }
export function isFeatureVisible(entry: FeatureEntry, ctx: FeatureContext): boolean;
export function visibleFeatures(ctx: FeatureContext): FeatureEntry[];
```

- [ ] **Step 1: Write failing tests.** `featureRegistry.test.ts`: ids unique and kebab-case; every group has ≥1 entry; every `route` either starts with `/help/` and names an id in `src/help/sections.ts`, or maps to a file under `apps/mobile/app/` (resolve `/x/y` → `app/x/y.tsx` or `app/x/y/index.tsx`; `/(tabs)/x` → `app/(tabs)/x.tsx`; `/` → `app/(tabs)/index.tsx`; strip query strings) — use `fs.existsSync`; every `visitRoutes` name maps to a file the same way (`installments/[id]` → `app/installments/[id].tsx`); `since` matches `/^\d{4}-\d{2}-\d{2}$/`; for each of the 11 locales, `featureCatalog.groups.<g>` and each entry's title/description/keywords exist and are non-empty. `featureConditions.test.ts`: viewer (`canEdit:false`) hides every entry with `'canEdit'`; personal account hides `sharedAccount`; non-investment hides `investmentAccount`; `accountCount: 1` hides `multipleAccounts`; `platform:'ios'`/`'web'` hides `android`; `flags:{}` hides both flagged entries, `{inboundMail:true}` shows the e-mail one.
- [ ] **Step 2: Run** `cd apps/mobile && npx jest src/features/catalog` — FAIL (modules missing).
- [ ] **Step 3: Implement the registry** with every feature the spec lists per group (spec § "Groups and members"), its conditions, `usedWhen` probes where a data signal exists, `tier:'pro'` for story, fat finder, basket compare, and `since` taken from `git log --diff-filter=A --format=%as -- apps/mobile/app/<route file> | tail -1` only when that date is on/after 2026-06-01 (omit otherwise). Financial health score → `route: '/'`. Help-article features → `/help/<sectionId>` with an existing id.
- [ ] **Step 4: Add i18n** `featureCatalog.title` ("All features"), `featureCatalog.groups.*` (Capture, Plan, Money, Insights, Prices, Together), `featureCatalog.items.<id>.{title,description,keywords}` (keywords: 3–8 comma-separated native synonyms, colloquial terms, common misspellings) in all 11 locales.
- [ ] **Step 5: Implement** `featureConditions.ts` (pure; `sharedAccount` = type ≠ `personal`).
- [ ] **Step 6: Run** `npx jest src/features/catalog src/i18n` and `npm run typecheck` — PASS.
- [ ] **Step 7: Commit** `WIP feature catalog: registry`.

### Task 2: Normalisation and search

**Files:**
- Create: `apps/mobile/src/features/catalog/catalogText.ts`, `apps/mobile/src/features/catalog/catalogSearch.ts`
- Modify: `apps/mobile/src/help/helpSearch.ts` (use `normalizeForSearch`), `apps/mobile/src/i18n/locales/*.ts` (settings keywords)
- Test: `apps/mobile/src/features/catalog/__tests__/catalogText.test.ts`, `catalogSearch.test.ts`; extend `apps/mobile/src/help/__tests__/helpSearch.test.ts`

**Interfaces:**
- Consumes: Task 1 `FeatureEntry`, `featureTitleKey` & friends, `isFeatureVisible`, `FeatureContext`; `PHONE_HUB_ROWS` (`settingsHubRows.ts`), `SETTINGS_ENTRIES` (`settingsRegistry.ts`); `searchHelpSections`.
- Produces:
```ts
export function normalizeForSearch(text: string): string;            // catalogText.ts
export interface SettingsSearchItem { key: string; label: string; description: string; keywords: string; route: string; }
export interface CatalogSearchInput { query: string; features: { entry: FeatureEntry; title: string; description: string; keywords: string }[];
  settings: SettingsSearchItem[]; help: HelpSection[]; }
export interface CatalogSearchResult { features: FeatureEntry[]; settings: SettingsSearchItem[]; help: HelpSearchResult[]; }
export const SEARCH_CAPS = { features: 8, settings: 5, help: 5 } as const;
export function searchCatalog(input: CatalogSearchInput): CatalogSearchResult;   // features pre-filtered by caller
export const settingsKeywordsKey = (key: string) => `settingsKeywords.${key}`;
```
- [ ] **Step 1: Write failing tests.** `normalizeForSearch('Łódź Ёлка')` → `'lodz елка'`; `normalizeForSearch('Їжак')` keeps `ї`. `searchCatalog`: empty/whitespace query → all three arrays empty; ranking title > keywords > description; token-prefix match (`'рассроч'` hits a title `Рассрочка`); a pl query without diacritics hits a keyword with them (`'zakupy'` vs `'zakupy, lista zakupów'`); caps applied; settings matched on keywords. `helpSearch.test.ts`: a query without diacritics finds a section whose title has them.
- [ ] **Step 2: Run** `npx jest src/features/catalog src/help` — FAIL.
- [ ] **Step 3: Implement** both modules; switch `searchHelpSections`'s comparisons to `normalizeForSearch` (snippet still cut from the original body).
- [ ] **Step 4: Add** `settingsKeywords.<key>` for every `PHONE_HUB_ROWS` key and every `SETTINGS_ENTRIES` key not on the phone, 11 locales (what is inside each screen: e.g. appearance → dark mode, theme, colour, language).
- [ ] **Step 5: Run** `npx jest src/features/catalog src/help src/i18n` + `npm run typecheck` — PASS.
- [ ] **Step 6: Commit** `WIP feature catalog: search`.

### Task 3: Visit ledger, usage probes, statuses

**Files:**
- Create: `apps/mobile/src/stores/featureVisitStore.ts`, `apps/mobile/src/features/catalog/featureStatus.ts`, `apps/mobile/src/features/catalog/featureUsageProbes.ts`, `apps/mobile/src/hooks/useFeatureVisitLedger.ts`
- Modify: `apps/mobile/app/_layout.tsx` (mount the hook), `apps/mobile/src/stores/authSessionActions.ts` (`logoutAction` clears the ledger next to the other resets)
- Test: `apps/mobile/src/features/catalog/__tests__/featureStatus.test.ts`, `featureVisitMatch.test.ts`, `featureUsageProbes.test.ts`

**Interfaces:**
- Consumes: Task 1 registry types.
- Produces:
```ts
// featureVisitStore.ts — MMKV id 'feature-visits'; same pattern as firstRunStore (pure resolver + store)
interface FeatureVisitState { visited: Record<string, string /* YYYY-MM-DD first visit */>; markVisited(ids: string[]): void; reset(): void; }
// featureStatus.ts
export const NEW_BADGE_DAYS = 60;
export function featuresForRouteName(routeName: string, registry?: readonly FeatureEntry[]): string[];
export interface FeatureStatus { used: boolean; isNew: boolean; isPro: boolean; }
export function resolveFeatureStatus(entry: FeatureEntry, a: { visited: boolean; probeHit: boolean; isFreeTier: boolean; today: Date }): FeatureStatus;
// featureUsageProbes.ts
export function runUsageProbes(probes: readonly UsageProbe[]): Partial<Record<UsageProbe, boolean>>; // sync reads of loaded store state, yes/no only
```
- [ ] **Step 1: Write failing tests.** `featureVisitMatch`: `featuresForRouteName('installments/[id]')` includes the instalments feature id; a route name equal to an entry's `route` without the leading slash matches it; an unrelated name → `[]`. `featureStatus`: visited → `used:true`; not visited + probe hit → `used:true`; neither → `used:false`; `since` 59 days ago → `isNew`, 61 days → not; `tier:'pro'` + free → `isPro`, + paid → not; the returned object has only booleans. `featureUsageProbes`: with mocked stores holding one expense → `expenses:true`; empty stores → all false; a receipt-source expense → `receiptExpenses:true`.
- [ ] **Step 2: Run** `npx jest src/features/catalog` — FAIL.
- [ ] **Step 3: Implement.** Store keeps first-visit dates only (`markVisited` ignores ids already present). The hook mirrors `useTelemetryScreenViews` (`navigationRef.addListener('state', …)`, `getCurrentRoute()?.name`) but runs regardless of the telemetry opt-out and sends nothing. Probes read state already in the stores (expense/income/budget/goal/debt/installment/subscription-manager/shopping-list/wallet/groups/import-batch stores — use whichever exist; drop a probe from `UsageProbe` and the registry if no store holds the signal).
- [ ] **Step 4: Run** `npx jest src/features/catalog src/stores` + `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `WIP feature catalog: ledger and statuses`.

### Task 4: Phone UI — catalog screen, header icon, quick action, chat prefill

**Files:**
- Create: `apps/mobile/app/features.tsx` (thin route), `apps/mobile/src/components/catalog/FeatureCatalogView.tsx`, `apps/mobile/src/components/catalog/FeatureTile.tsx`, `apps/mobile/src/components/catalog/CatalogSearchResults.tsx`, `apps/mobile/src/features/catalog/useFeatureCatalog.ts` (builds `FeatureContext`, runs probes, resolves statuses, runs search with localized strings)
- Modify: `apps/mobile/app/(tabs)/_layout.tsx` (TabHeader search icon left of the bell), `apps/mobile/src/components/home/HomeHeroHeader.tsx` (same), `apps/mobile/src/stores/quickActionStore.ts` (`all_features`, default `true`), `apps/mobile/src/components/home/HomeQuickActionStrip.tsx` (route `/features`, label `featureCatalog.title`, icon), `apps/mobile/src/components/settings/widgets/WidgetsSettings.tsx` (label map), `apps/mobile/src/features/dashboard/railQuickLinks.ts` (exclude `all_features`), `apps/mobile/app/help/index.tsx` (a "Browse all features" link), `apps/mobile/src/features/chat/useChatScreenData.ts` (+ chat route) for `prefill` + new conversation, i18n (strings below, 11 locales)
- Test: `apps/mobile/src/features/catalog/__tests__/useFeatureCatalog.test.ts` (pure parts), extend `railQuickLinks` and `quickActionStore` tests

**Interfaces:**
- Consumes: Tasks 1–3 exports.
- Produces: route `/features` accepting `?focus=1`; chat route param `prefill` (string) → new conversation, input set, not sent; `QuickActionKey` gains `'all_features'`.
- [ ] **Step 1: Write failing tests:** `DEFAULT_VISIBILITY.all_features === true` and `all_features` is last in `QUICK_ACTION_KEYS`; `buildRailQuickLinks` never returns an `all_features` link even when visible; the pure catalog builder groups visible entries in `FEATURE_GROUPS` order and attaches statuses.
- [ ] **Step 2: Run** them — FAIL.
- [ ] **Step 3: Implement the screen.** Header (title `featureCatalog.title`, back). Search field on top (autofocus when `focus=1`). Empty query → group headings + `FeatureTile`s (icon, title, one-line description, status chip "You use this"/"Not tried yet", optional "New" and "Pro" chips; no numbers). Non-empty → `CatalogSearchResults`: sections Features / Settings / Help (only non-empty sections), then the footer "Ask the assistant: “q”". Tapping a feature or settings row → `router.push(route)`; help → `/help/<id>`; footer → AI Chat tab with `prefill`. Flag probes: call `useInboundReceiptStore.getState().probe()` and `useDeveloperAppsStore.getState().probe()` on mount, as `SettingsHubMobile` does. New strings: `featureCatalog.searchPlaceholder`, `.status.used`, `.status.notTried`, `.badge.new`, `.badge.pro`, `.results.features|settings|help`, `.askAssistant` (with `{{query}}`), `.empty`, `.browseAll`.
- [ ] **Step 4: Header icons** (`search-outline`, `textInverse`, accessibility label `featureCatalog.searchPlaceholder`) → `router.push('/features?focus=1')`.
- [ ] **Step 5: Quick action + maps + rail exclusion + help link + chat prefill.**
- [ ] **Step 6: Run** `npx jest` (full, apps/mobile) + `npm run typecheck` + `npx eslint` on touched files — PASS.
- [ ] **Step 7: Commit** `WIP feature catalog: phone UI`.

### Task 5: Desktop — catalog grid, top-bar search, command palette, Ctrl+K

**Files:**
- Create: `apps/mobile/src/components/catalog/FeatureCatalogView.web.tsx` (at ≥1024 a multi-column grid; below, the phone view), `apps/mobile/src/components/catalog/desktop/CommandPalette.tsx`, `apps/mobile/src/components/catalog/desktop/TopBarSearchField.tsx`, `apps/mobile/src/features/catalog/paletteNavigation.ts` (pure ↑/↓/Enter index logic over flattened results incl. the ask footer)
- Modify: `apps/mobile/src/components/WebTopBar.tsx` (field left of the account pill), `apps/mobile/src/components/WebShell.web.tsx` (`DesktopShell`: palette state + `useDesktopShortcut('mod+k', open, { allowInInput: true, description })` — its hooks stay above the early return), `apps/mobile/src/components/expenses/desktop/ExpensesDesktop.tsx` (remove its `mod+k`; keep `/`), `apps/mobile/src/features/privacy/privacyToggle.ts` comment, shortcut cheat-sheet copy if it lists the removed binding
- Test: `apps/mobile/src/features/catalog/__tests__/paletteNavigation.test.ts`

**Interfaces:**
- Consumes: Task 4's `useFeatureCatalog` (same data on both platforms), chat `prefill` param.
- [ ] **Step 1: Failing test:** `paletteNavigation` — ↓ from last wraps to first, ↑ from first wraps to last, Enter on the footer index yields `{kind:'ask'}`, empty results → only the footer when query non-empty.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** the pure module, then the palette (`SheetDialog`/`DesktopDialogFrame` like other desktop dialogs; no `Esc` registration — RN `Modal` owns it), the top-bar field (opens the palette on focus/click, shows `Ctrl K` / `⌘K` via `formatComboForDisplay`), the global binding, the grid view, and the `mod+k` removal.
- [ ] **Step 4: Run** `npx jest src/features src/components` + `npm run typecheck` — PASS.
- [ ] **Step 5: Commit** `WIP feature catalog: desktop`.

### Task 6: Verify, document, finish

**Files:**
- Create: `docs/wiki/features/feature-catalog.md`; a new help section `user_docs/<lang>/47-all-features.md` ×11 (registered in `scripts/generate-help-content.js`, `apps/mobile/src/help/sections.ts`, `docs/marketing/help/build_help.py`)
- Modify: `docs/wiki/index.md` (link under the mobile hub), `docs/wiki/log.md`, `docs/wiki/features/desktop-keyboard-shortcuts.md` (mod+k moved to the palette), `apps/mobile/src/features/whatsNew/whatsNewEntries.ts` (append an entry for the catalog, 11 locales)
- [ ] **Step 1: Run** `npm run dev:web`; at desktop width: Ctrl+K from the dashboard and from inside the Transactions search field opens the palette; search "raty"/"budżet" in pl and "рассрочка" in ru; Enter opens; footer opens a new chat with the text prefilled. Verify the visit ledger by logging `getCurrentRoute().name` for budgets/analytics tabs and an `installments/[id]` screen, and fix registry `visitRoutes` if a tab reports a different name. Screenshot.
- [ ] **Step 2: Run** `npm run lint && npm run typecheck && npx jest` in `apps/mobile` — PASS.
- [ ] **Step 3: Finish** with the `finish-aba-task` skill (issue, wiki page with invariants: no counters; ids permanent; conditions apply to search; ledger local-only), help regeneration, squash into one `ABA-<N> Add the All features catalog and search` commit. Do not push without approval.
