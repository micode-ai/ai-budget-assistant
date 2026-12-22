# Private expense in a shared account — plan

Idea: `docs/product-ideas/private-expense-in-shared-account.md`.
Contracts: `docs/contracts/private-expense-in-shared-account.md`.

## Decisions

- No owner override: the partner is often the owner.
- One redaction point (Prisma middleware) instead of auditing each read site.
- The amount is sent to other members (devices sum locally) and masked by the UI.
- Reveal clears the flag from a cron, so readers never compare dates.
- Not offered in personal, encrypted or trip accounts, nor on debt or recurring rows.

## Tasks

- [x] Schema, migration, shared types, DTOs
- [x] Redaction middleware, request context, write guard
- [x] Service rules; family feed, shared push, anomaly, rule learning suppressed
- [x] Backups, data export, comments, edit history, receipt split, merge
- [x] AI, shared caches built redacted
- [x] Reveal cron
- [x] Mobile: SQLite, sync, form toggle, detail, masked rows (phone and desktop), 11 locales
- [x] Unit tests; scenarios run once against a real Postgres
- [x] Security review: 7 findings, fixed
- [x] Wiki, user docs, issue (ABA-1003), commit
- [ ] Public help site: `python docs/marketing/help/build_help.py` (not run)

## Follow-ups

- Amounts are masked in the transaction lists and the detail view only; analytics drill-down,
  map and merchant screens show the figure next to "Private expense".
- Bots, crons and MCP have no viewer, so authors see their own private rows redacted there.
- Manual check on a device with two members of one account.
