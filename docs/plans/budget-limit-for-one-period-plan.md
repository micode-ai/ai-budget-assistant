# Budget limit for one period — plan

Contract: [`docs/contracts/budget-period-limit.md`](../contracts/budget-period-limit.md).

## Scope

In: override for the current or next period, optional note, progress / projection / alerts / history /
charts / AI / story use it, phone and desktop web.
Out: stopping a normal amount edit from rewriting history; per-category overrides; offline queue;
rollover (the app has none).

## Tasks

- [x] shared-types: `BudgetPeriodOverride`, progress and history fields
- [x] shared-utils + API twin `budget-period-limit`, with tests
- [x] Prisma model and migration
- [x] API: endpoints, progress, history, alerts
- [x] API consumers: chat tool, story, chart loader, insights, AI context, public API, backups
- [x] Mobile: SQLite column, pull mapping, API client, store actions
- [x] Mobile: progress and every other limit reader
- [x] UI: control on the budget detail (shared by phone and desktop), history mark
- [x] i18n (11 locales), user help, wiki page
- [x] Typecheck, tests, review

## Not verified

- [ ] The control on a real phone and in the desktop web dialog
- [ ] The migration against a real database (hand-written; checked against the schema by review only)
- [ ] Marketing landing rebuild (refused by a local privacy guard; help content does not feed it)
