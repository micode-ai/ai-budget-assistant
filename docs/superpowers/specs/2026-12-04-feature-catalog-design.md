# Feature catalog and search ("All features")

Status: draft for approval · 2026-12-04 · step 2 of the feature-discoverability work
(step 1: ABA-920, settings grouped into labelled sections)

## Why

The app has many features users never find: several are reachable only from one strip on the
Analytics tab, one only from a push, help only through Settings. A code audit mapped every screen to
its entry points; an ideation pass named the root cause "there is no index" — a user who wonders
"can the app do X?" has nowhere to ask. This step builds that index: one registry of user-facing
features, a catalog screen grouped by job, and a search that covers features, settings and help.
The registry is also the base the later steps reuse (a data-driven "For you" slot, a first-week card,
Budgets → Plan).

Two audiences, both in scope: a new user in their first week learning what exists, and an
established user who logs daily and never opened half the app.

## Goals

- From any tab, one tap reaches a search; one tap from the home quick actions reaches the catalog.
- Every user-facing feature appears in the catalog exactly once, in a job-based group, with a
  one-line description, and opens its screen in one tap.
- Search finds a feature by its name, its description, or a synonym in the user's language
  ("кредит" / "raty" → instalment plans), plus settings rows and help articles; with no hit it offers
  to ask the AI chat.
- Each tile may show a status: **You use this**, **Not tried yet**, **New**, **Pro**.
- Phone and desktop web (≥1024) in the same task.

## Non-goals

- The "For you" slot, first-week card, Plan tab, moving tools out of Settings (later steps).
- Migrating the Analytics DiscoveryStrip, What's New, quick actions or chat chips onto the registry.
- Any server change. Any use of server telemetry for the statuses.

## Anti-goals

- **No counters shown to the user** — no "opened 5 times", no "3 of 7", no number derived from what
  the user did. Statuses are words, not numbers. (Product owner, 2026-12-04.)
- A search that returns nothing for a reasonable query in Polish or Russian because only English
  titles are indexed.
- A tile that opens a screen the user cannot use (viewer on a write flow, a flagged-off feature, an
  investment screen on a personal account) or a dead route.
- The catalog drifting from the app: a feature removed or renamed while its tile still points at it.

## Constraints

- Offline-first: the catalog and search work with no network (all data is in the bundle).
- i18n: every visible string and every keyword list in all 11 locales
  (`en de es fr pl ru ua be nl pt br`); search must fold case and diacritics (`ł`→`l`, `ё`→`е`).
- Typography and contrast rules from `CLAUDE.md` (Montserrat via `theme.textStyles`, `FONT_SIZE_STEPS`,
  theme tokens, `textInverse`/`onSemantic`), shared primitives (`components/shared/Button`,
  `EmptyState`) for new UI.
- New screen needs a navigation header (title + back) on the phone.
- Platform splits are component-level `.web.tsx`, never route-level; `src/` never imports `app/`.

## Approaches considered

- **Static registry in the bundle — chosen.** Typed entries in `src/features/catalog/`; titles,
  descriptions and keywords in the locale files. Offline, testable, changes ship with the release
  that changes the feature.
- Derive from `app/` routes — rejected: routes carry no name, group, description or conditions.
- Server-provided catalog — rejected: no offline, and the catalog only changes with a release.

Entry point on the phone (product owner's pick, A): a search icon in every tab header next to the
alerts bell, plus an **All features** tile at the end of the home quick actions. Rejected: B (tile +
search at the top of Settings only — too hidden) and C (header icon only — a magnifier reads as
"search transactions", not "what can this app do").

## Design

### Registry — `src/features/catalog/featureRegistry.ts`

```ts
type FeatureGroup = 'capture' | 'plan' | 'money' | 'insights' | 'prices' | 'together';
interface FeatureEntry {
  id: string;                 // stable, kebab-case, permanent once shipped (ledger keys on it)
  group: FeatureGroup;
  icon: string;               // Ionicons name
  route: string;              // a real app route; a feature with no screen of its own opens
                              //   its help article: `/help/<sectionId>`
  visitRoutes?: string[];     // expo-router route names that count as a visit, if not just `route`
  usedWhen?: UsageProbe;      // local yes/no data check that also counts as "used" (see ledger)
  tier?: 'pro';               // shows the Pro badge for free users; tile still opens (paywall is
                              //   the feature's own job)
  since?: string;             // YYYY-MM-DD the feature shipped, drives the "New" badge
  when?: FeatureCondition[];  // all must hold for the tile to show
}
type FeatureCondition =
  | 'canEdit'            // accountStore.canEdit()
  | 'sharedAccount'      // current account type is not personal
  | 'investmentAccount'
  | 'multipleAccounts'   // user belongs to 2+ accounts
  | 'android'            // native Android only
  | { flag: 'inboundMail' | 'publicApi' }; // hidden until the flag's probe answers "available" —
                                             // also offline; the catalog runs the same probes
```

Strings: `featureCatalog.groups.<group>`, `featureCatalog.items.<id>.title|description|keywords`
(keywords = comma-separated synonyms, colloquial words and common misspellings in that language;
not translations of the English list).

Groups and members (the builder fills ids and routes from this; every feature below gets a tile
unless its condition hides it):

- **Capture** — add expense, scan receipt, voice expense, add income, voice income, scan invoice,
  receipt vault, bank & CSV import, Wise import, Android notification auto-capture (`android`),
  e-mail receipts (`inboundMail`), chat bots (Telegram/WhatsApp/Slack). Write entries carry `canEdit`.
- **Plan** — budgets, goals, debts & loans, instalment plans (opens debts; `visitRoutes` include
  `/installments/*`), subscriptions manager, wishlist, month-end close-out, scenario simulator,
  spending calendar, utilities, safe-to-spend (help article).
- **Money** — wallet, currency exchange, transfers between accounts, converter, exchange-rate alerts,
  net worth, investments (`investmentAccount`), accounts, all-accounts view (`multipleAccounts`).
- **Insights** — analytics, AI chat, spending story (pro), fat finder (pro), Wrapped, real salary,
  reports & export, alerts (anomalies), achievements, financial health score (opens the home tab, where its widget lives — there is no help article).
- **Prices** — personal inflation index (help article or its Analytics anchor), Inflation Shield,
  products & price history, community price map, receipt price check (help article), shopping list,
  basket compare (pro), store leaflets.
- **Together** — shared expense groups, receipt splitting (help article), trip accounts (account
  create), family feed (`sharedAccount`), purchase requests (`sharedAccount`), invite members,
  children costs, pet costs, vehicle costs, referral.

Settings-only configuration (appearance, notifications, AI, security, connected apps, developers…)
is NOT a tile — it is found through the Settings source of the search.

### Usage ledger — `src/features/catalog/featureVisits.ts` (+ a small persisted store)

- Records, per feature id, only the date of the **first** visit — a set, never a count.
- Written by one hook mounted in the root layout that watches the current route pattern (the same
  `navigationRef.getCurrentRoute()` pattern telemetry uses) and marks every entry whose `route` /
  `visitRoutes` match. Independent of server telemetry and of the "Share usage statistics" switch:
  it never leaves the device. Cleared on sign-out.
- Statuses, at most one per tile, in this priority:
  - **You use this** — the feature is *used*: visited at least once, OR the device already holds its
    data (seeding, below).
  - **Not tried yet** — not used. (Product owner's pick, 2026-12-04: an established user should see
    what they have skipped.)
  - **New** — an extra badge, beside either of the above, when `since` is within the last 60 days.
  - **Pro** — an extra badge when `tier: 'pro'` and the user is on the free tier.
  None of these is a number.
- **Seeding from data (so an upgrade does not show a daily user's features as untried).** An entry
  may declare `usedWhen?: UsageProbe` — a cheap local check that the feature has data on this
  device/account: expenses exist (add expense), a receipt-sourced expense (scan receipt), a
  voice-sourced one (voice expense), incomes, budgets, goals, debts, instalment plans, tracked
  subscriptions, shopping-list items, wallet balances, groups membership, an imported batch, etc.
  The builder picks probes from existing stores/repositories (SQLite on native; already-loaded stores
  on web); a feature with no sensible probe relies on visits only. Probes run when the catalog opens,
  never on a hot path, and only answer yes/no.

### Search — `src/features/catalog/catalogSearch.ts`

Pure function `searchCatalog(query, sources) → { features, settings, help }`:
- Normalisation: lower-case, Unicode NFD, strip combining marks, map `ł→l`, `ё→е`, `і/ї→и` NOT
  folded (Ukrainian/Belarusian letters stay — folding them would mis-match Russian).
- Features: match on title (rank 1), keywords (rank 2), description (rank 3); token-prefix match, so
  "рассроч" finds "рассрочка".
- Settings: on the phone, the hub rows (`settingsHubRows`); on desktop, the settings registry
  entries (`settingsRegistry`), because desktop has no Reference-data hub and lists its children
  directly. Matched on label, description and **new per-row keywords** (`settingsKeywords.<key>`, 11
  locales — e.g. appearance: "dark mode, theme, colour, language"; security: "PIN, password,
  encryption") so a query for what is *inside* a settings screen finds it.
- Help: the existing `searchHelpSections`, changed to use the same normalisation (case + diacritics
  folding) — this also improves the help screen's own search.
- Conditions apply to search results as to tiles.
- Each section capped (features 8, settings 5, help 5); empty query → no results (the catalog shows).
- Footer, always shown with a non-empty query: **Ask the assistant: “<query>”** → AI Chat tab, a
  **new conversation**, with the query prefilled in the input (not sent). Needs a new prefill
  parameter on the chat route, read by `useChatScreenData` (which feeds both chat layouts).

### Phone UI

- Route `app/features.tsx` (thin) → `src/components/catalog/FeatureCatalogView(.web).tsx`.
  Header "All features" with back. A search field on top; empty query shows the catalog (group
  heading + tiles: icon, title, one-line description, status badge); a query shows the three result
  sections + the ask-the-assistant footer.
- Header search icon in `TabHeader` (`app/(tabs)/_layout.tsx`) and `HomeHeroHeader`, left of the
  bell, opens `/features?focus=1` (field focused, keyboard up).
- Quick action `all_features` (label "All features"), appended last, **visible by default for new
  and existing users** (the store already falls back to `DEFAULT_VISIBILITY` for a missing key and
  appends it), opens `/features` (not focused). Hidden for viewers like the rest of the strip. It is
  **excluded from the desktop rail's quick links** — the top-bar search covers desktop.
- Help center index gets a link "Browse all features" (cheap second door).

### Desktop UI (≥1024)

- `WebTopBar`: a compact search field ("Search features, settings, help… Ctrl K") left of the
  account pill. Focusing it or pressing **Ctrl+K / Cmd+K** opens a command palette dialog (results
  as on the phone, keyboard ↑/↓/Enter; Esc is RN `Modal`'s own — do not register one); Enter on the
  ask footer opens the chat.
- `/features` on desktop: a multi-column grid of the same groups, search field on top.
- Ctrl+K opens the palette **everywhere, including inside text fields** (register it with the
  registry's allow-in-input option, or add one). The Transactions screen's own `mod+k` (focus its
  search, ABA-533) is removed; its search keeps `/`. Update the shortcut cheat sheet accordingly.

## Tests (the builder writes them; these are the must-haves)

- Registry integrity: unique ids; every `route` (and each `visitRoutes` pattern — written as
  expo-router route names such as `installments/[id]`, the shape `getCurrentRoute().name` returns)
  resolves to a file
  under `app/` or to a help section id that exists; every group non-empty; every title /
  description / keywords key present and non-empty in all 11 locales.
- Conditions: viewer hides `canEdit` entries; flags off hide flagged entries; personal account hides
  `sharedAccount`; non-Android hides `android`.
- Status resolution: "You use this" after a visit or a positive probe, else "Not tried yet"; "New"
  only within 60 days of `since`; Pro only on the free tier; no status exposes a number.
- Search: diacritics folding (pl/ru), prefix match, keyword hit for a ru and a pl synonym, ranking
  title > keyword > description, conditions applied, empty query → empty.
- Ledger: marks on first matching route, never stores a count, cleared on sign-out.

## Left to the builder

- Exact icons, the 60-day window as a named constant, result caps.
- Whether the ledger store is MMKV (native) + the web storage adapter the other persisted stores use.
- Keyword lists per locale (aim: 3–8 synonyms per feature, real colloquial terms).
- Wiki page `docs/wiki/features/feature-catalog.md`, user docs section (new help section →
  three registrations), What's New entry for the catalog itself.
