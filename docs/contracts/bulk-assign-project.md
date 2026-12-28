# Contract — set a project on many expenses

## API: `PATCH /api/v1/expenses/bulk`

Guards unchanged (`JwtAuthGuard`, `AccountContextGuard`, `ViewerBlockGuard`, `TripArchivedGuard`).

| Field | Meaning |
|---|---|
| `ids` | 1–500 expense ids, server PK or clientId |
| `projectId` absent | project links untouched |
| `projectId: null` | every live project link of the rows is soft-deleted |
| `projectId: string` | server PK or clientId of a live project **of this account**; other links of the rows are soft-deleted, this one is created or revived |

A `projectId` that does not resolve is `404` and **nothing** in the request is applied. Ids that are not
in the account (or are another member's private rows) are skipped. `isDeleted: true` ignores `projectId`.
`Expense.updatedAt` is bumped, so change feeds re-deliver the row.

## Mobile

- `features/projects/bulkAssignProject.ts`
  - `countsInProjectTotal(e)` — the one rule for the project screen's total (`!isDeleted && !isDebt`).
  - `planProjectAssign(expenses, ids, projectId, userId)` → `{ ids, moved, totals }`: rows that
    actually change, how many leave another project, per-currency totals of the counted ones.
  - `addableExpenses(expenses, project, withinDates, userId)` — candidates for the project screen: no
    project, counted, not planned, not split-receivable.
- `expenseStore.assignExpensesToProject(ids, projectId | null): Promise<void>` — sends chunks of 500,
  then writes memory and `project_expenses`. Rejects without local changes for the chunk that failed.
  A row the server does not have yet gets its project with its own create push.
