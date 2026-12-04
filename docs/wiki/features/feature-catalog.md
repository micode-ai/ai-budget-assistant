# All features catalog

*Hub: [mobile-app](../mobile-app.md) · related: [settings-desktop-shell](settings-desktop-shell.md),
[desktop-keyboard-shortcuts](desktop-keyboard-shortcuts.md), [home-screen](home-screen.md),
[help-content-pipeline](help-content-pipeline.md)*

## What this is

One registry of every user-facing feature, a catalog screen that draws it grouped by job
(capture, plan, money, insights, prices, together), and one search over three sources — features,
settings rows, help articles — with an "Ask the assistant" fallback. Each tile may carry a
word-only status. Phone and desktop web (≥1024) ship together; everything runs offline from the
bundle, no server change. Design: `docs/superpowers/specs/2026-12-04-feature-catalog-design.md`.
How many features exist is whatever `FEATURE_REGISTRY` holds — never restate it as a number.

## Entry points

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

## Known gaps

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
  Next steps: a data-driven "For you" slot, Budgets → Plan, a first-week card.
