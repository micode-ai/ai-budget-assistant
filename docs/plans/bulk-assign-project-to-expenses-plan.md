# Add many past expenses to a project at once — plan

## Decisions

- A row already in another project is **moved**; the confirm says how many will move. The app treats an
  expense as having one project (`setExpenseProject` replaces the link).
- "Add expenses" on the project screen lists only rows without a project; when the project has dates, a
  switch (on by default) limits the list to them.
- The action is server-first (as bulk vehicle / pet assignment): an offline retry of the row cannot
  express "removed from project", so nothing changes locally until the server accepts.
- The total before confirming is counted by the project screen's own rule and shown per currency, so
  currencies are never added together.
- A new project with dates does not offer this automatically (open question left open).

## Checklist

- [x] API: `BulkUpdateExpensesDto.projectId` (`string | null`), resolve by id or clientId in the account, tests
- [x] Mobile: pure planner (`features/projects/bulkAssignProject.ts`) with tests
- [x] Mobile: store action `assignExpensesToProject`, local join-table writer that survives re-adding
- [x] Mobile: picker sheet, confirm, phone bulk bar, desktop bulk bar
- [x] Mobile: "Add expenses" on the project screen
- [x] i18n (11 locales), help docs
- [x] tsc, jest, review (2 findings fixed)
- [ ] Check on a phone and in a browser (not done in this run)
