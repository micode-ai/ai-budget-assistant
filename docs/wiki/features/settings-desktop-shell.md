# Settings desktop shell

*Hub: [mobile-app](../mobile-app.md)*

## What this is

On web at ≥1024px, settings becomes a two-pane layout: a 280px left nav and the selected screen as
the right pane, both inside one page scroll. Native and narrow web are untouched.

## Entry points

- `apps/mobile/src/features/settings/settingsRegistry.ts` — **the single source of truth**
- `apps/mobile/src/features/settings/settingsGroups.ts` — group order, header labels, `groupInOrder`
- `apps/mobile/src/features/settings/settingsHubRows.ts` — the phone hub's rows, each with a `group`
- `apps/mobile/src/components/settings/SettingsRoute.{tsx,web.tsx}` — where the decision is made
- `apps/mobile/src/components/settings/` — one extracted component per settings screen
- `apps/mobile/src/components/SheetDialog.tsx` + `sheetDialog.geometry.ts`
- `apps/mobile/src/components/webLayout.constants.ts` — `SETTINGS_NAV_WIDTH`

## Key concepts

**Settings is drawn in labelled groups, the same on phone and desktop (ABA-920).** Order: Account · Personalise · Capture &
connect · Data · Help (help center, support, what's new, about) · Share — plus a desktop-only Admin
group for admins. `groupInOrder` keeps item order and omits an empty group, so a group whose rows are
all flag-gated or admin-only never draws an orphan header. Pane and link rows mix inside a group; the
outbound arrow alone marks a link (the old panes / divider / links split is gone). The phone hub's
rows are data in `settingsHubRows.ts`; the component only draws them and wires the support dot and
the share action by row key.

**The registry decides what a row is.** Each entry is either a `pane` (`width: 'form'` = a 720px
left-aligned cap, or `'full'` for a list) or a `link` that navigates out of the shell. The rule:
*if it changes how the app behaves for you it is a pane; if it is a place you work it is a link.*
Three destinations stay links permanently — wallet, shopping list, purchase requests — because
settings is their only entry point and they can never be dropped. (Subscriptions used to be a
fourth; it left settings in ABA-923 and is reached from the Plan tab, see [plan-tab](plan-tab.md).)

**`SettingsRoute.web.tsx` is a real no-op split, not a re-export.** Below 1024 it early-returns the
same frame as the native file, so Metro's native graph never reaches the shell, the registry or the
left pane.

**The registry also feeds desktop search.** The "All features" command palette searches
`settingsRegistry` entries one by one (phone search uses `settingsHubRows`), matched on label,
description and `settingsKeywords.<key>` — see [feature-catalog](feature-catalog.md).

**All seventeen route files stay, and there is deliberately no `app/settings/_layout.tsx`.** The
selection IS the URL, so a bookmark and a reload work with no routing change — and route-level
`.web.tsx` resolution is unverified in this repo.

**A pane's child is a route, not a dialog.** Both shapes — the detail of a list, and a form that
creates something — are reached with `router.push`, render full-page under `WebShell`, and return by
the stack header's back arrow, which restores the pane because the selection is the URL.

## Invariants

- **The system bottom inset is added by `SettingsScreenScroll` and `SettingsScreenKeyboardScroll`, never by a screen** (ABA-1098): left to each screen, twelve forgot it and their last card sat under the navigation bar. `SettingsScreenList` still leaves it to its screen.
- A row label beside an icon shrinks (`fieldLabelWrap`): a long one wraps instead of pushing the chevron off the card.
**Check the screen's root before swapping it into a pane.** The reflex from five identical
extractions is wrong about a third of the time: one root was a `KeyboardAwareScreen`, one a
`SafeAreaView edges={['bottom']}`, one a bare `ScrollView`, one a `FlatList`.

**A pane stays mounted across an account switch** — a defect class that does not exist on a
stack-based phone screen. Screens that loaded once in a mount effect showed the previous account's
data; the fix is one `useAccountStore.subscribe` clearing caches, not an edit in each of the eight
places that write `currentAccountId`.

**The test for dialog-vs-route is "is this a leaf?", not "detail or form?"** A dialog must host a
screen *in full*, and a screen whose only edit and delete affordances live in `<Stack.Screen>`'s
`headerRight` cannot be hosted by one.

**Do not add a child route to `SETTINGS_ENTRIES`.** Their absence from the registry is exactly what
keeps their `headerShown: true`, and that back arrow is the return path the whole model depends on.

**A create form must not be dialog-hosted here.** `account/create`'s trip card ends in
`router.dismissAll()`, and an RN `Modal` is not a route — so it survives a `POP_TO_TOP` and would be
left floating over the tabs with a fresh screen pushed underneath.

**A hosted dialog must HOST the existing component**, driven through a ref handle, never a second
implementation — that is what stops the desktop layer drifting from mobile about what an edit does.

**Nothing under `src/` may import from `app/`.** `@/*` maps only to `./src/*`. Extracting a screen
into `src/` also removes a phantom expo-router route, since everything under `app/` is a route
unless excluded.

**`SETTINGS_ENTRIES` is declared in drawing order, and every entry has a `group`.** A test asserts
the array equals its grouped order, so a promoted row keeps its place in its group.

**Phone and desktop must not drift.** `settingsHubRows.test.ts` checks both directions: every phone
row that is a registry key has the same group, route, flag and action; every registry entry has a
phone row except the reference-data screens (phone reaches them through the Reference data row) and
`admin` (phone keeps its own admin card). A new settings destination needs a row on both surfaces.

**A bottom-anchored `Modal` must add `insets.bottom`.** The app is edge-to-edge, so a fixed
`paddingBottom` puts the last row under the system nav bar — on a three-button device it is not just
clipped but untappable. `SheetDialog` owns that inset for the sheets it wraps.

**Tools left Settings (ABA-931).** The "My tools" group and its wallet, shopping list, purchase
requests and groups rows are gone, along with the purchase-requests badge in `SettingsNav` and
`SettingsHubMobile`; `ENTRY_POINT_ONLY_ROUTES` (routes whose only door was a settings row) is now `[]`.
Their doors are the Plan tab (groups, shopping list, purchase requests — [plan-tab](plan-tab.md)) and the
account switcher menu (Wallet). Before that, Groups was a permanent link (ABA-646) so a user who hid the
`groups` quick action still had a door. Design: `docs/superpowers/specs/2026-12-05-tools-out-of-settings-design.md`.

**Developers and Connected apps are gated on `publicApi` (Public API phase 1).** Both panes carry
`requiresFeature: 'publicApi'`, learned like `inboundMail`: `developerAppsStore.probe()` calls
`GET /developer/apps`, and a 404 (every route answers 404 while `PUBLIC_API_ENABLED` is off) sets
`availability: 'unavailable'`. There is no config field on `/users/me` for it — the runtime answer
is the flag. The phone hub draws both rows behind the same store value, so neither surface can show
one row without the other. The one-time client secret lives only in `developerAppsStore`'s memory
and is cleared on "I've saved it" and on sign-out.

## Known gaps

- A pane's child routes are **uncapped**: they stretch to the full viewport while the pane they came
  from stops at 720. The fix is shell-level, not one per screen.
- `import` never becomes a pane — it is a five-file wizard whose preview and column mapper are
  full-width workspaces.
- The money tools stay in Settings until they have another home (a Plan tab / feature catalog are
  the planned next discoverability steps).
- Nothing renders a component in CI, so layout, focus traps and contrast across all accents and both
  themes are verified by hand.

## History

ABA-508 (wave 1) · ABA-510 (wave 2) · ABA-511 (wave 3) · ABA-512 (wave 4 — the three rows that live
outside `app/settings/`, which is where the pane-child question had to be answered) · ABA-483 (the
nav-bar inset, copy-pasted into eight sheets before anyone hit it) · [ABA-920](https://github.com/micode-ai/ai-budget-assistant/issues/960)
(labelled groups on both surfaces, Help and phone Groups rows — first step of the feature-discoverability work).
