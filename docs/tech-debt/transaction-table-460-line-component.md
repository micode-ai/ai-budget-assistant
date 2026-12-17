---
id: transaction-table-460-line-component
title: 'Desktop TransactionTable is a 960-line file with a 460-line main component'
status: closed
priority: P3
module: 'apps/mobile'
created_at: 2026-12-17
orchestration_run: f38ae21b-9fe9-4011-9d2f-d744bcf7eed3
---

# Desktop TransactionTable is a 960-line file with a 460-line main component

## What's wrong
`apps/mobile/src/components/expenses/desktop/TransactionTable.tsx` is 961 lines. `TransactionTable` (line 144 to ~604) holds column definitions, sorting, selection, row rendering and the row menu wiring together; only small helpers (`SortButton`, `RowCheckbox`, `HeaderCheckbox`, `RowMenuButton`) are separate. It is not mentioned in any existing tech-debt file.

## Why it matters
It is the densest desktop-only surface: any new column or row action touches the same function as sort and selection logic, which makes the change hard to review and easy to break for the narrower breakpoints (`TABLE_MIN_WIDTH = 940`).

## Proposed fix
- Move column config into a `transactionColumns.ts` descriptor list.
- Extract a `TransactionRow` component and a `TransactionTableHeader`.
- Extract selection state into `useTransactionSelection`.
- Move the small helper components into their own files.

## Files involved
- `apps/mobile/src/components/expenses/desktop/TransactionTable.tsx`

## Progress
### 2026-12-17 — run f38ae21b-9fe9-4011-9d2f-d744bcf7eed3
Done in ABA-975: composer 961→~270 lines; extracted `transactionTable/` (TransactionTableHeader, TransactionRow, useTransactionSelection, tableControls, tableStyles, rowHelpers). A column descriptor list was deliberately skipped (column widths remain style entries). Closed.
