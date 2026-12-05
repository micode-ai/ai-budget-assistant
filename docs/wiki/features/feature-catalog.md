# All features catalog

*Hub: [mobile-app](../mobile-app.md) · related: [settings-desktop-shell](settings-desktop-shell.md),
[desktop-keyboard-shortcuts](desktop-keyboard-shortcuts.md), [home-screen](home-screen.md),
[help-content-pipeline](help-content-pipeline.md), [plan-tab](plan-tab.md)*

## What this is

One registry of every user-facing feature, a catalog screen that draws it grouped by job
(capture, plan, money, insights, prices, together), and one search over three sources — features,
settings rows, help articles — with an "Ask the assistant" fallback. Each tile may carry a
word-only status. Phone and desktop web (≥1024) ship together; everything runs offline from the
bundle, no server change. Design: `docs/superpowers/specs/2026-12-04-feature-catalog-design.md`.
How many features exist is whatever `FEATURE_REGISTRY` holds — never restate it as a number.

## Entry points

- Wallet, shopping list, purchase requests and groups no longer have a Settings row (ABA-931): the
  catalog tiles remain, and their doors are the Plan tab and the account menu ([plan-tab](plan-tab.md)).
- `apps/mobile/src/features/catalog/featureRegistry.ts` — `FEATURE_REGISTRY`, the single source:
  id, group, icon, route, `visitRoutes`, `usedWhen` probe, `tier`, `since`, `when` conditions
- `apps/mobile/src/features/catalog/featureConditions.ts` — `isFeatureVisible` / `visibleFeatures`
- `apps/mobile/src/features/catalog/featureStatus.ts` — `featuresForRouteName` (visit matching),
  `resolveFeatureStatus`, `NEW_BADGE_DAYS`
- `apps/mobile/src/features/catalog/featureUsageProbes.ts` — yes/no data probes over loaded stores
- `apps/mobile/src/features/catalog/catalogSearch.ts`, `catalogText.ts` — `searchCatalog` and the
  case/diacritics folding; `catalogModel.ts` — tiles, sections, settings search items (phone hub
  rows vs. the desktop `settingsRegistry`)
- `apps/mobile/src/features/catalog/useFeatureCatalog.ts` — the one hook both layouts read
- `apps/mobile/src/features/catalog/paletteNavigation.ts` — palette ↑/↓/Enter logic (pure)
- `apps/mobile/app/features.tsx` — thin route (`?focus=1` focuses the field) →
  `src/components/catalog/FeatureCatalogView(.web).tsx` → `FeatureCatalogMobile` /
  `desktop/FeatureCatalogDesktop`; results in `CatalogSearchResults.tsx`, tiles in `FeatureTile.tsx`
- `apps/mobile/src/components/catalog/desktop/CommandPalette.tsx`, `TopBarSearchField.tsx` — the
  desktop palette and the top-bar field that opens it
- `apps/mobile/src/components/WebShell.web.tsx` — palette state and the `mod+k` binding
- `apps/mobile/src/stores/featureVisitStore.ts` + `src/hooks/useFeatureVisitLedger.ts` (mounted in
  `app/_layout.tsx`) — the device-local visit ledger
- `apps/mobile/src/features/chat/chatPrefill.ts` — the `prefill` param the ask footer hands the chat
- Phone doors: the search icon in `TabHeader` (`app/(tabs)/_layout.tsx`) and `HomeHeroHeader`, the
  `all_features` quick action (`HomeQuickActionStrip.tsx`), "Browse all features" on `app/help/index.tsx`
- Tests: `apps/mobile/src/features/catalog/__tests__/`
- User docs: `user_docs/<lang>/47-all-features.md`

## Key concepts

**Registry, not routes.** Routes carry no name, group, description or condition, so the catalog is
a static typed list; strings are `featureCatalog.items.<id>.title|description|keywords` in every
locale. `keywords` are per-language synonyms and colloquialisms, not a translation of the English
list. A feature with no screen of its own routes to `/help/<sectionId>`. Settings-only
configuration is not a tile — search reaches it through the Settings source.

**Status = visited OR has data.** "You use this" when the ledger has a visit for the id or the
entry's `usedWhen` probe sees data in an already-loaded store (so an upgrade does not show a daily
user's features as untried); otherwise "Not tried yet". "New" is added within `NEW_BADGE_DAYS` of
`since`; "Pro" when `tier: 'pro'` and the user is on the free tier (the tile still opens — the
paywall is the feature's own job). Probes re-run when their stores change, because on web the
stores fill after the screen mounts.

**Three search sources.** Features match title > keywords > description by token prefix
("рассроч" finds "рассрочка"); settings rows match label, description and `settingsKeywords.<key>`
— phone uses the hub rows, desktop the `settingsRegistry` entries, since desktop has no
reference-data hub; help uses `searchHelpSections` with the same folding. Each section is capped;
an empty query shows the catalog instead.

**Desktop palette.** The top-bar field and `Ctrl`/`Cmd`+`K` open `CommandPalette` (↑/↓/Enter from
its own field's `onKeyPress`, Esc is RN `Modal`'s). `/features` on desktop is a multi-column grid.

## Invariants

**No counters or numbers about the user's own behaviour, anywhere.** Statuses are words only —
You use this / Not tried yet / New (≤60 days) / Pro; the ledger stores a first-visit date per id,
never a count. Product decision (2026-12-04): a number ("opened 5 times", "3 of 7") turns
discovery into a scoreboard.

**Feature ids are permanent once shipped.** They are the keys of the persisted visit ledger and
of the i18n strings; renaming one silently resets that feature to "Not tried yet" for everyone and
orphans its strings.

**Conditions hide a feature from tiles AND search.** `when` (`canEdit`, `sharedAccount`,
`investmentAccount`, `multipleAccounts`, `android`, `{ flag }`) is applied before both, so search
can never surface a screen the user cannot use. A flagged feature stays hidden until its probe
(`inboundReceiptStore` / `developerAppsStore`) answers `available` — offline or unknown counts as
off, never as on.

**The visit ledger is device-local.** MMKV id `feature-visits`, never sent, independent of
server telemetry and of the "Share usage statistics" switch, and reset on logout
(`authSessionActions.ts`) so the next account on the device starts clean.

**`visitRoutes` REPLACE `route` for matching.** An entry whose route is shared with another
feature (instalments open `/debts`) must not be marked by visiting that other screen; an entry
that should also count its own route lists it in `visitRoutes`.

**Help-article features match the dynamic route `help/[id]` by its `id` param**, never a bare
`help/[id]`: every help article shares that route name, so name-only matching would mark every
help-backed feature on the first article opened.

**`Ctrl`/`Cmd`+`K` opens the palette everywhere, including inside RN `TextInput`s.** It is
registered in `DesktopShell` with `allowInInput`, which depends on the capture-phase listener in
`useDesktopShortcuts.ts`: react-native-web's `TextInput` stops keydown propagation, so a
bubble-phase listener never hears a key typed there.

**While the palette is open a shortcut scope silences the screen behind it** (`useShortcutScope`
in `CommandPalette`). Without it, Enter on a palette row also opened the transactions table's
cursor row underneath. `mod+k` itself is `aboveScopes`, so a second press inside the palette is
swallowed instead of reaching the browser.

**The Transactions screen's own `mod+k` was removed**; its search keeps `/`. Two registrations of
the same combo would make the palette lose on that screen (most recent registration wins).

**"Ask the assistant" opens a new chat with the text prefilled, not sent** (`chatPrefillHref` →
`/(tabs)/chat?prefill=…`, read by `useChatScreenData`, capped at `CHAT_PREFILL_MAX`). A search
query is not a confirmed question, so the user reads and sends it themselves (spec decision).

**The `all_features` quick action is excluded from the desktop rail** (and from the desktop
widgets settings list): the top-bar search covers desktop. On the phone it is visible by default
for new and existing users and hidden for viewers like the rest of the strip.

## "For you" — one contextual suggestion on home

The catalog's second half: instead of waiting for the user to look, the home screen shows at most one
card pointing at a feature they have not tried, chosen because of something they already do. Design:
`docs/superpowers/specs/2026-12-04-for-you-slot-design.md`.

**Entry points.**
- `apps/mobile/src/features/forYou/forYouRules.ts` — `FOR_YOU_RULES`, the ordered rule list (trigger
  → registry feature); order is priority, first eligible wins. Copy: `forYou.rules.<ruleId>.body`.
- `selectForYou.ts` — the pure selector (`resolveForYou`, `snoozeForYou`); `forYouGate.ts` — when a
  pick may be made at all (`forYouActive`, `forYouSettled`, `decideForYou`);
  `buildForYouCandidates.ts`; `openForYou.ts` — opening marks the feature visited.
- `useForYouSuggestion.ts` — called ONCE per dashboard (`DashboardMobile`, `DashboardDesktop`), its
  result passed down as `HomeWidgetContext.forYou`; `ForYouCard.tsx` under
  `src/components/home/widgets/`.
- `apps/mobile/src/stores/forYouStore.ts` — MMKV `for-you`: current rule, per-rule snooze dates, the
  day the last suggestion ended.
- Shared with the catalog: `useFeatureContext.ts` (`useFeatureContext`, `useFeatureUsage`) and the
  account-keyed seed store in `featureUsageSeeding.ts`.

**Cadence.** The current suggestion stays until it stops being eligible — no reshuffle. Opened or
"Not now" (snooze `FOR_YOU_SNOOZE_DAYS`) ends it and starts a `FOR_YOU_GAP_DAYS` gap; ineligible for
any other reason (account switch, tier, trigger false) drops it silently with no gap. The widget
renders nothing when no rule fires — no empty card, no fallback queue.

**Invariants.**
- **Rule ids are permanent once shipped** — they key the persisted snooze map and the i18n strings.
- **No numbers about the user in the copy** ("You scan receipts", never "12 receipts"), as for the
  catalog.
- **A pick is never made or persisted from a not-yet-loaded store.** Native: after the transactions
  hydrate for this account (`hydratedAccountId`) and the debts load (`loadedAccountId`). Web: also the
  dashboard's transactions readiness, which needs a pull stamp for the CURRENT account
  (`pullStampForAccount`) — an account-blind `lastPullAt` let a failed pull on a newly switched
  account count as loaded, and a condition rule got picked and stuck ahead of the data rules. Seed
  probes must have answered (installments: plans actually loaded, not "load started"). A failed seed
  fails open, a failed debt or plans load fails closed (no card until the next load).
- **Pro features are never suggested to a free user** (user's decision) — the slot never leads to the
  paywall, although the catalog shows those features with a Pro badge.
- **Opening from the card marks the feature visited** (`openForYou`). Registry `visitRoutes` can
  exclude the route a feature opens on (`installments` → `/debts`), so relying on the ledger alone
  brought that card back after every tap.
- **Not in a What's New session** (`whatsNewStore.shownThisSession`), and **no work while the widget
  is hidden** or the desktop first-run view hides the rail.
- **State is device-local, per signed-in user, shared across that user's accounts**, never sent,
  reset on logout with the seed store and the debt store.
- **Close-out is suggested once ever** — the slot is for discovery, not a monthly reminder.

**The first-week card is the sibling slot for brand-new users.** While it is visible (and until the
day after it ended) "For you" makes no pick and persists nothing — see
[first-week-card](first-week-card.md).

**Context hints are the in-screen sibling.** A hint is about the thing on the current screen, not a
feature in general; while the home "This account only" hint shows, "For you" does not offer
`all-accounts` and waits for that hint's decision before it picks — see
[context-hints](context-hints.md).

## Known gaps

- "For you": a financial-month anchor changed in settings can leave the close-out window stale until
  the next day or account switch.
- "For you": the account-blind "store already holds data" seed skip for tracked subscriptions and
  shopping items can answer a probe from the previous account's rows.
- `Ctrl`/`Cmd`+`K` is inert while another dialog (`aria-modal`) is open — deliberate: a pick
  navigates away, and a screen's own `Modal` would stay drawn over the next route.
- The admin settings row is excluded from desktop search (no keywords or description; it already
  sits in the settings pane for the one user who has it).
- The top-bar field opens the palette on click, not on focus — RN-web's `Modal` returns focus to
  its opener on close, which would reopen it.
- Search keywords are per UI language: a Polish word does not match in the English UI.
- The Pro badge can show for a paying user on an offline cold start until the subscription loads.
- Children, vehicles and pets can appear both as a feature and as a settings row in desktop search.
- Help matches the whole query as a substring; features match by token prefix — the two sections
  can disagree on a multi-word query.
- A background shortcut that re-registers while the palette is open lands above the scope's floor
  and can fire.

## History

- ABA-920 — settings drawn in labelled groups: the first discoverability step.
- ABA-921 — this catalog and search. Users could not find features buried in Analytics and
  Settings; a code audit plus a Fable ideation pass named the root cause "there is no index".
  Next steps: a data-driven "For you" slot, Budgets → Plan (done, ABA-923,
  [plan-tab](plan-tab.md) — it draws its sections from this registry's `plan` group), a first-week card.
- ABA-922 — the "For you" slot: one contextual suggestion on home, on-device rules over this
  registry. Reviews caught picks made from stores that had not loaded (native hydration, web pull
  failures, web account switch) — hence the readiness invariant.
