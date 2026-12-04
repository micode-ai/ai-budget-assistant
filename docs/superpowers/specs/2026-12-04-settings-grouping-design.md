# Settings grouping: headed groups on phone and desktop

Status: draft for approval · 2026-12-04 · first step of the feature-discoverability work

## Why

Users do not find features the app already has. The audit (feature-to-entry-point map, then a
Fable ideation pass) found that Settings is one flat card of 24 rows with no headers on the phone
(`src/components/settings/SettingsHubMobile.tsx`), and the desktop left pane is the same flat list
split only into panes / divider / links (`src/features/settings/settingsRegistry.ts`). Tools people
use for their money (Wallet, Subscriptions, Shopping list, Purchase requests) sit between
Appearance and Security; Help is reachable only as Settings → About → Help; Groups has no row on
the phone at all.

This is the cheapest visible fix and the first of several steps (next: a feature registry with
search and a catalog; then a "For you" slot, Budgets → Plan, a first-week card on phone).

## Goals

- Settings reads as labelled groups, the same groups in the same order on phone and desktop.
- The money tools are grouped and first, so someone opening Settings to look for them sees them.
- Help is a row of its own; Groups gets a phone row.

## Non-goals

- Moving any row out of Settings. Wallet, Subscriptions, Shopping list and Purchase requests stay
  until they have another home (Plan tab / catalog) — `ENTRY_POINT_ONLY_ROUTES` still holds.
- Search in Settings (belongs to the registry/catalog step, built once for the whole app).
- Changing any destination screen, the pane/link mechanics, or the Reference-data sub-hub on phone.

## Anti-goals

- Any row becomes harder to reach than today, or disappears for some user (feature-flagged rows
  keep their flags; the admin card stays as is).
- Phone and desktop drift into different groupings.

## Approaches considered

- **A. Headed groups, every row kept, tools group first — chosen.** Low risk, nothing disappears.
- B. Groups and move the tools out of Settings — right eventually, but before Plan/catalog exist it
  would remove the main door to four features.
- C. A plus a search field — deferred to the registry step so search is built once.

## Design

Groups, in this order (rows in this order within each):

| Group | Phone rows | Desktop rows (registry keys) |
|---|---|---|
| My tools | Wallet, Subscriptions, Shopping list, Purchase requests (badge), **Groups (new on phone)** | wallet, subscriptions, shoppingList, purchaseRequests, groups |
| Account | Profile, Accounts, Plan, Security | profile, accounts, subscription, security |
| Personalise | Appearance, Widgets, Notifications, AI | appearance, widgets, notifications, ai |
| Capture & connect | Bank import, Bots, E-mail receipts (flag), Connected apps (flag) | import, bots, emailReceipts, connectedApps |
| Data | Reference data, Data, Developers (flag) | categories, merchants, products, tags, projects, children, vehicles, pets, data, developers |
| Help | **Help (new row → `/help`)**, Support (dot), What's New, About | help (new link), support, whatsNew, about |
| Share | Referral, Share app | referral, shareApp |

Phone: profile card and pending-sync chip stay on top; each group is a small uppercase header over
its own card of rows (same row component as today); admin card and logout stay at the bottom.

Desktop: the left pane draws the same group headers; within a group, pane rows and link rows mix,
and a link keeps its outbound arrow (that, not position below a divider, is what tells them apart).
The panes/divider/links split goes away.

One source of truth for the grouping: the registry gains a `group` on every entry and an ordered
`SETTINGS_GROUPS` list; the phone hub takes its group order from the same list. A test asserts
every registry entry has a group, groups render in `SETTINGS_GROUPS` order, and the phone hub and
desktop registry place each shared destination in the same group.

i18n: seven group-header keys, in all 11 locales. Help row reuses `help.title`; Groups reuses
`groups.title`; the phone Groups row needs a one-line description key (11 locales).

The About screen keeps its own Help link.

## Left to the builder

- Whether the phone hub keeps its own row list (with icons/descriptions) plus a `group` field, or
  renders from the registry — either is fine as long as the group test above holds.
- Group-header styling (follow the typography rules: Montserrat family, a `FONT_SIZE_STEPS` size).
- Updating the stale comments in `SettingsHubMobile.tsx` ("all 20 rows, one card") and the registry
  header ("deliberately has no group headers").
- Wiki: `docs/wiki/features/settings-desktop-shell.md` and the settings section of user docs.
