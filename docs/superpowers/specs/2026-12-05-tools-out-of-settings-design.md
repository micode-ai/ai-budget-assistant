# Tools out of Settings: each tool lives where it is thought about

Status: approved 2026-12-05 · step 7 of the feature-discoverability work (after ABA-920 settings
grouping, ABA-921 catalog, ABA-922 "For you", ABA-923 Plan tab, ABA-924 first-week card, ABA-927/928
context hints)

## Why

Settings still opens with a "My tools" group: Wallet, Shopping list, Purchase requests, Groups. They
sit there only because a phone has no room for more tabs (the registry comment says so). Settings is
the last place anyone looks for a tool, and the Plan tab now exists as a home for "money before you
spend it". The settings-grouping spec deferred this move until Plan and the catalog existed; both do.

## Goals

- The "My tools" group leaves Settings on phone and desktop.
- Every one of the four tools keeps a **permanent door that cannot be hidden**, on phone and desktop.
- Phone and desktop web (≥1024) ship together (repo rule).

## Non-goals

- Changing any destination screen (wallet, shopping list, purchase requests, groups).
- Removing quick actions, home widgets, rail quick links or catalog tiles — they stay as extra doors.
- Changing catalog groups or the "For you" rules. Server changes.

## Anti-goals

- A tool becoming unreachable for anyone: a user who hid the quick action and the widget, a viewer,
  a trip or shared account, the web.
- Numbers about the user's own behaviour in any new copy (standing rule). The user's money and items
  (item names, balances) are content and may be shown.
- Drawing not-yet-loaded data as fact (web readiness rule): a skeleton, never "empty", before the load
  answered.

## Approaches considered (user's choice: A)

- **A. Spread by meaning — chosen.** Shopping list, purchase requests and groups become Plan sections;
  the wallet's permanent door is the account menu.
- B. A separate "Tools" screen reached from home / the top bar — rejected: another place to go, which
  is what Settings already was.
- C. Only delete the rows and forbid hiding those quick actions — rejected: breaks the promise that
  quick actions are configurable.

## Design

### Plan gains three sections

Added to the Plan screen (`docs/wiki/features/plan-tab.md` — phone list and desktop board), same
section shape as today (header, "+", "See all →", one to three rows, empty state = one inviting line
with its "+", skeleton until loaded):

| Section | Shown when | Rows | "+" opens | "See all →" opens |
|---|---|---|---|---|
| Shopping list | always | the active list's first unchecked items (names) | add item on the active list (or a new list if none) | `/shopping-list` |
| Purchase requests | the catalog shows `purchase-requests` for this account (shared accounts) | pending requests, ones waiting for my vote first (title, amount) | new request | `/purchase-requests` |
| Groups | always (groups are not account-scoped) | up to three groups with my balance in each (owed to me / I owe) | new group | `/groups` |

- Placement (designer's call): Shopping list and Purchase requests after Wishlist (all "think before
  buying"); Groups after Debts & instalments (both "who owes whom").
- Visibility follows the catalog's conditions unchanged; viewers / archived trips get no "+" (groups
  "+" stays, since groups are not account-scoped — as in the groups screen today).
- These three are **not** in the registry's `plan` group (catalog groups stay: prices, together,
  money). Plan adds them through its explicit id → section map, which the plan-tab spec already uses.
- Seeing a section does not mark a feature visited; opening it does (Plan's existing rule).

### Wallet: a row in the account menu

The account switcher menu (phone hero and desktop top bar — the menu that already holds "All
accounts together", the display currency and "Manage accounts") gains a **Wallet** row: the balances
of the current account. Always present, cannot be hidden, works for viewers (read-only screen as
today). The home `wallets` / `netCapital` widgets and the Kantor / Transfers quick actions stay.

### Settings

- The `tools` group and its four rows leave `SETTINGS_ENTRIES` (phone hub and desktop two-pane).
- The purchase-requests badge that rode on the Settings row moves to the Plan section header (same
  source, no new counter text — a dot, as the row had).
- Routes leave `ENTRY_POINT_ONLY_ROUTES` where they were there only for Settings.

### Copy and docs

Section titles, empty-state invitations and the menu row label in 11 locales, word-only. Wiki:
`plan-tab.md`, `settings-desktop-shell.md`, the four tools' pages (their doors), `feature-catalog.md`
if it lists doors. User docs: the help sections that say "Settings → Wallet / Shopping list /
Purchase requests / Groups" are updated in 11 locales.

## Left to the builder

- Component names and file layout under `src/components/plan/`; desktop board column for each section.
- Which store selectors feed each section and whether Plan loads the shopping-list and groups stores
  itself (once per account per session, sequentially — the plan-tab loading rule).
- Exact row counts and visual details within the shared primitives and typography rules.
