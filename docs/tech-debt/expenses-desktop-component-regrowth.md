---
id: expenses-desktop-component-regrowth
title: 'ExpensesDesktop is one function of about 750 lines'
status: closed
priority: P3
module: 'apps/mobile'
created_at: 2026-12-24
orchestration_run: 4f1a5afc-91f5-4e48-9e6d-c25575dd35a2
---

# ExpensesDesktop is one function of about 750 lines

## What's wrong
`apps/mobile/src/components/expenses/desktop/ExpensesDesktop.tsx` is 1,025 lines. `ExpensesDesktop()` starts at line 102 and runs to roughly line 870, where `createStyles` begins. It holds state for facets, row selection, the create dialog, draft resume, the categorize flow, the kind dropdown, the row context menu and onboarding hints. The earlier item (`expenses-desktop-screen-god-file.md`) was closed at 921 lines.

## Why it matters
It changed in about 22 commits over three months, so each desktop parity task (ABA-964) edits the same function, and there is no way to test one concern without rendering all of them.

## Proposed fix
- Move facet and kind filtering into a `useLedgerFacets` hook with unit tests.
- Move the top-hint and saved-views-hint state (about lines 448-470) into their own hook.
- Move the create-dialog and draft-resume state into a `useDesktopCreateDialog` hook.
- Keep layout and wiring in the component.

## Files involved
- `apps/mobile/src/components/expenses/desktop/ExpensesDesktop.tsx`

## Progress

### 2026-12-24 — run 4f1a5afc-91f5-4e48-9e6d-c25575dd35a2
Solved in ABA-1029 (issue #1072). The three proposed hooks (`useLedgerFacets`,
`useTransactionsHintSlots`, `useDesktopCreateDialog`) with tests, plus `DesktopTopBar` and
`DesktopBulkBar`. The file went from 1,025 lines to about 560. Not checked by eye in a browser.
