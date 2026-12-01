---
id: desktop-keyboard-shortcuts
title: 'Keyboard shortcuts for the desktop web app (search, new transaction, row navigation)'
status: building
priority: P2
created_at: 2026-09-08
jira_ticket:
orchestration_run: 93545ba3-8d0a-4326-8436-b7b94ee48332
---

# Keyboard shortcuts for the desktop web app (search, new transaction, row navigation)

## User story
As someone who does their bookkeeping from a laptop on `app.ai-budget.pl` rather than a phone, I want a few keyboard shortcuts — jump to search, add a transaction, move between rows, close a dialog — so that reviewing and logging transactions doesn't require reaching for the mouse for every single action.

## Value hypothesis
The last several releases (ABA-289 through ABA-514) built out a genuine desktop design language for the web app — a top bar, a facet rail, a dense transactions table with day grouping and multi-select, dialogs that host the same edit forms as native screens. That's real investment in the desktop-as-a-workspace use case, but nothing in it is reachable without a mouse yet: no shortcut opens the composer, focuses the facet search, or steps through the table. Every other desktop-first finance/productivity tool (Notion, Linear, most banking dashboards) treats a handful of core shortcuts as table stakes once a table-and-dialog UI exists — and this app already has the UI, just not the keys. This is a small addition that meaningfully raises perceived polish for exactly the audience the desktop work was built for (someone doing a monthly reconciliation session, not a quick phone check).

## Sketch
- A small set of global shortcuts, desktop-web only (`useIsDesktopWeb()` gated, same as every other desktop-only surface in this codebase): `/` or `Ctrl/Cmd+K` focuses the facet-rail search / opens a lightweight command palette; `n` opens the new-expense dialog; `Esc` closes the open dialog/sheet (`SheetDialog`/`ExpenseDialog` already have a close handler to wire this into); `↑`/`↓` moves the row-focus/selection in the transactions table, `Space` toggles the focused row's checkbox (extends `useExpenseMultiSelect`'s existing `rangeBetween`/`selectIds`).
- Implement as one small hook (`useDesktopShortcuts`) mounted once in `WebShell`, dispatching to the currently active screen via a lightweight registered-handler pattern (screens register/unregister their own key actions on focus) rather than one god switch statement — mirrors how `RootNavigator`'s cross-cutting hooks are composed for mobile.
- Must not fire while focus is inside a text input/textarea (standard `document.activeElement` guard) or a shortcut would hijack normal typing in the composer or a form field.
- Add a small "?" shortcuts-help overlay (press `?`) listing the active bindings — cheap to build, and it's how a first-time desktop user discovers the feature exists at all.

## Open questions
- Command palette (searchable list of actions/pages) vs. just a focus-jump to the existing facet search — palette is more powerful but meaningfully more scope; a v1 could ship search-focus + a couple of action keys and add the palette later if it proves useful.
- Should shortcuts be user-customizable, or is a small fixed set fine for v1 (fixed set is far cheaper and matches most apps' actual usage)?
- Any conflict with browser-native shortcuts (`Ctrl+K` is used by some browsers' own address-bar focus) — worth checking before committing to a binding.

## Cost estimate
About 1 week: one shared hook + a handful of per-screen registrations (transactions table, dashboard, dialogs) + the help overlay; no backend change.
