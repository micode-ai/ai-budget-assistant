# Prisma schema changes and migrations

*Hub: [api](../api.md)*

## What this is

How a database schema change reaches production, and the one failure nothing in the pipeline catches.

## Entry points

- `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/`
- `scripts/deploy.sh` (runs the `migrator` compose service)

## Invariants

**Database.** Prisma ORM. Schema at `apps/api/prisma/schema.prisma`. Uses `@map("snake_case")` for column names. Prod `DATABASE_URL` includes `connection_limit=10` (see `docker-compose.prod.yml`) to cap the connection pool. **A `schema.prisma` field change MUST land with its migration in the same commit — nothing in the pipeline catches a missing one (ABA-558)**: lint, typecheck, tests and the deploy all pass, `prisma generate` happily builds a client that selects the new column, `prisma migrate deploy` has nothing to apply, and the first query to touch it fails at runtime in production. ABA-556 added `ExpenseItem.lineDiscount` without a migration and broke `ExpensesService.findAll` — the whole transactions list, not just the receipt-split feature it shipped — for everyone. **Monitoring cannot see this**: `/health` runs `SELECT 1` and never touches the table, so the container reported `healthy` and `uptime-check.yml` stayed green throughout; Sentry was the only signal. To recover, author the migration and apply it through the **standard `migrator` service** (`docker compose -f docker-compose.prod.yml --env-file .env.production --profile migrate run --rm migrator`, the same command `scripts/deploy.sh` runs) after copying the migration folder to `/opt/ai-budget` — never by hand-editing the database, which leaves `_prisma_migrations` without the row and makes the next deploy re-apply it. To audit for drift without a shadow DB, diff the `@map`ped columns in `schema.prisma` against `information_schema.columns` on prod; note a `String[]` field has no `@db` column type of its own and will read as a false positive.

**Never edit an applied migration.** A `migration.sql` that has run in any environment is frozen —
create a new migration instead.

**Drop a column in two deploys.** First ship code that stops reading and writing it, then the
migration that drops it; `prisma migrate deploy` runs inside `scripts/deploy.sh` against the
persistent `ai-budget_postgres_data` volume, so order destructive steps accordingly.

**A migration authored without a shadow database is unvalidated.** SQL from `prisma migrate diff`
or written by hand has not been applied anywhere until the production deploy — say so in the
handoff so it gets a from-scratch review first.

**The phone migrates itself, separately.** Mobile SQLite changes ship in app updates through raw DDL
in `apps/mobile/src/db/client.native.ts`: `CREATE TABLE IF NOT EXISTS` for a new table, an idempotent
`ALTER TABLE ... ADD COLUMN` wrapped in `runOnceSync` (`runOnce.ts`) for a new column. The Drizzle schema
in `src/db/schema/index.ts` only types queries — a Drizzle table alone creates nothing, and existing
installs fail on the first query. An importable entity also mirrors `externalRef` and `importBatchId`.
`client.web.ts` is a mock and usually needs nothing.

## History

ABA-556 (the missing migration) · ABA-558 (the rule) · ABA-971 (the migration safety rules moved here from the retired `aba-db-engineer` agent).
