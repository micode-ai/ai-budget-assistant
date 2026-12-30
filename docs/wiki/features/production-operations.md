# Production operations

*Hub: [api](../api.md)*

## What this is

The production stack on the Hetzner VPS, the deploy pipeline and its guards, backups, disk
pressure, and ops alerting — the detail behind the short rules in `CLAUDE.md`'s *Production*
section. Runbooks live in `docs/ops/`.

## Entry points

`docker-compose.prod.yml`, `scripts/deploy.sh`, `.github/workflows/deploy.yml`, `.github/workflows/api-quality.yml`
`scripts/check-no-shared-utils-runtime-import.sh`, `scripts/check-api-deps-hoisted.js`
`.github/workflows/backup-db.yml`, `scripts/backup-db.sh`, `scripts/prune-backups.sh`
`.github/workflows/docker-gc.yml`, `scripts/docker-gc.sh`, `.github/workflows/infra-diagnostics.yml`
Runbooks: `docs/ops/restore-runbook.md`, `docs/ops/disaster-recovery-runbook.md`, `docs/ops/disk-pressure.md`

## Key concepts

Hetzner VPS (Hetzner cloud), Docker Compose. Stack defined in `docker-compose.prod.yml`.

`budget-db-prod` (postgres:16-alpine, 512M), `budget-redis-prod` (redis:7-alpine, 320M — `maxmemory 256mb allkeys-lru`), `budget-api-prod` (1G, `NODE_OPTIONS=--max-old-space-size=768`), `budget-admin-prod` (256M), plus shared `accounting-nginx` (separate stack) reverse-proxying `api.ai-budget.pl` and `admin.ai-budget.pl`. API container has **no host port mapping** — reach it only through nginx or the docker network. **API memory (ABA-163)**: without an explicit `NODE_OPTIONS=--max-old-space-size`, Node auto-caps the V8 heap at ~half the container limit (~256M at 512M), which OOM-crashed the backup export. Compose sets heap to 768 and `deploy.resources.limits.memory` to 1G — keep them in sync (heap + ~150M non-heap must fit under the limit).

**Inbound mail container (ABA-644).** `budget-inbound-mail-prod` (`apps/inbound-mail`, receive-only SMTP for forwarded e-receipts) is behind the compose profile `inbound-mail` and is never started unless `.env.production` has `INBOUND_MAIL_CONTAINER=true`. It publishes host port **25** (IPv4, which bypasses `ufw`), has no `env_file`, and sits only on the isolated `inbound-mail-net` network shared with `api` — no route to Postgres or Redis. Runbook and activation steps: `docs/ops/inbound-mail.md`; feature: `docs/wiki/features/inbound-e-receipts.md`.

Volumes: `ai-budget_postgres_data`, `ai-budget_redis_data` (preserve across deploys; never `docker volume prune` without filters).

**DB backups (ABA-163, Phase 1).** `.github/workflows/backup-db.yml` — nightly cron (`0 2 * * *` UTC, off-host so it survives a VPS outage) + `workflow_dispatch`. SSHes to the VPS, runs `pg_dump -Fc` inside `budget-db-prod`, streams it to the runner, validates it (size ≥10 KB + `pg_restore --list` object count), `age`-encrypts (asymmetric — runner holds only `AGE_PUBLIC_KEY`; the private key is **offline**, never in CI), and publishes it as a Release asset (`ai_budget-YYYY-MM-DD.dump.age`, tag `backup-YYYY-MM-DD`) in the private repo `BACKUP_REPO` via `BACKUP_REPO_TOKEN` (PAT, `contents:write`). Logic lives in `scripts/backup-db.sh` (dump+sanity+encrypt; mockable via `LOCAL_DUMP`) and `scripts/prune-backups.sh` (GFS retention 7 daily/4 weekly-Sunday/6 monthly-1st; mockable via `RELEASES_FILE`/`DRY_RUN`). Failure → Telegram alert (same pattern as `uptime-check.yml`). Restore: `docs/ops/restore-runbook.md` (decrypt → scratch-restore → verify → prod `pg_restore --clean --if-exists`). RPO ≤24 h. Redis is **not** backed up (cache/ephemeral). Receipt images are in-DB `Bytes`, so the dump captures them (and grows with them — revisit object storage if a dump exceeds a few hundred MB). Phases 2–4 (infra fault tolerance, HA, mobile local backup) deferred — see `docs/superpowers/specs/2026-05-29-postgres-backup-phase1-design.md`.

Deploy (ABA-1117): push to `development` triggers `.github/workflows/deploy.yml`, which builds the API, migrator and admin images on GitHub's runners and pushes them to `ghcr.io/micode-ai/ai-budget-*:<commit>`, next to the quality gate. Then SSH → `scripts/deploy.sh`: remember the running images as `:previous`, pull, `prisma migrate deploy`, give the new images the name `:latest`, `up -d --force-recreate api admin`, ask both from inside their containers. **A version that does not answer within two minutes is replaced by `:previous`** and the run fails; any failed run alerts the ops channel. By hand on the server: `bash scripts/deploy.sh rollback`, or `bash scripts/deploy.sh` without `IMAGE_TAG` to build there when the registry cannot be used. The server signs in to the registry with the run's own short-lived token, so no credential is stored on it. The last step cleans up (`docker image prune -f` + `docker builder prune -af`). Verify-step polls `https://api.ai-budget.pl/api/v1/health` for up to 120 s. **Pre-deploy guard (ABA-317)**: `deploy.yml` runs `scripts/check-no-shared-utils-runtime-import.sh` on the runner *before* the SSH step — a runtime `import`/`require` of `@budget/shared-utils` in `apps/api/src` fails the deploy (the API has no build step for workspace packages, so it loads the shared-utils TS barrel and prod Node ESM crash-loops on `ERR_UNSUPPORTED_DIR_IMPORT`). Mirrored by an `apps/api` ESLint `no-restricted-imports` rule (`allowTypeImports`). `import type` is fine; copy runtime values into an API-local util. The same script also fails on any **relative** import from `apps/api/src` into `packages/` or `apps/` — **specs included**, because `nest build` compiles them: one such import (even type-only) widens tsc's output root, the image gets `dist/apps/api/src/main.js` instead of `dist/main.js`, and prod 502s (ABA-751). A spec that needs a shared-utils value loads it with a plain `require()` and a local type. **A second guard (ABA-810)**: `scripts/check-api-deps-hoisted.js` fails the deploy when `package-lock.json` has a runtime package under `apps/api/node_modules/` — `Dockerfile.api` copies only the ROOT `node_modules` into the runner, so a nested package passes build, typecheck and tests and then crash-loops prod on `Cannot find module` (nodemailer 10 took the API down ~20 min on 2026-11-16). npm nests a package after a `-w apps/api` install or when another workspace keeps a different version hoisted; fix by deleting that lock entry and folder and re-running `npm install --legacy-peer-deps`. **Build-cache pruning matters**: images are built on the VPS each deploy and the build cache accumulated ~4 GB → disk hit 89% (ABA-165); the per-deploy `builder prune` is NOT enough on its own — **`deploy.yml` is path-filtered** (`apps/api/**`, `apps/admin/**`, `packages/**`, `docker/**`, `docker-compose.prod.yml`, `scripts/deploy.sh`), so a stretch of mobile/marketing/docs work means `deploy.sh` never runs and the cache grows untouched. That is how ABA-165 recurred as **ABA-432** a week after the last API deploy: 3.35 GB of cache + a 1.8 GB `buildkit/metadata_v2.db` put `/` at 88%. The scheduled **`.github/workflows/docker-gc.yml`** (`scripts/docker-gc.sh`, Sunday 01:00 UTC an hour before `backup-db.yml`, plus `workflow_dispatch`) is what actually bounds it; it no-ops below 70% and alerts only when the disk is **still** above 85% after cleaning. `.github/workflows/infra-diagnostics.yml` (manual `workflow_dispatch`) dumps a `docker system df` + `du` breakdown over SSH when disk needs investigating. **One Docker daemon is shared with `marketing-ai-*`, `accounting-*`, `legalka-bot` and `shared-nginx`, so `docker volume prune` (any filter) and `docker image prune -a` are both forbidden here** — the volumes include `ai-budget_postgres_data`, and unused-but-tagged images are another project's rollback target. Runbook: `docs/ops/disk-pressure.md`.

**Slow queries (ABA-1121).** `docker logs budget-db-prod 2>&1 | grep duration:` lists statements over one second, without
parameter values. Totals per statement live in `pg_stat_statements`:
`docker exec budget-db-prod psql -U postgres -d postgres -c "select calls, round(mean_exec_time) ms, round(total_exec_time/1000) total_s, left(query,120) from pg_stat_statements order by total_exec_time desc limit 20"`.
The extension is in the `postgres` database, not in `ai_budget`: it counts the whole server from there, and the
application's schema, migrations and backups stay free of it. A new database volume needs
`create extension pg_stat_statements` once. Any change to the `postgres` service in `docker-compose.prod.yml`
recreates the container on the next deploy, so the database is away for a few seconds.

**Snap-installed Docker is held and disabled.** (`snap refresh --hold docker`, `snap disable docker`) after the 2026-04-27 incident where snap auto-refresh hijacked `/var/run/docker.sock` from the apt-installed daemon. Do not re-enable snap docker; only the apt-installed `dockerd` (system data root `/var/lib/docker`) owns prod state.

**Quality gate before the deploy (ABA-1021).** `deploy.yml` calls `.github/workflows/api-quality.yml` and its deploy job `needs:` it: API lint (`lint:check`, errors only), typecheck of API/admin/inbound-mail, admin and inbound-mail lint, and the API (two shards) and inbound-mail unit tests. The e2e suites are not included. The same workflow runs on pull requests and pushes to `main`. It adds the length of the longest test shard to every deploy. There is no skip switch: to ship past a red suite, fix or skip the spec in a commit.

Adding env vars: `docker restart` does NOT reload `env_file`. Must `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --force-recreate <service>`.

**CORS (ABA-151).** `main.ts` builds `corsOrigins` from `process.env.CORS_ORIGIN.split(',')` (falls back to `localhost:8081`/`:3001` when unset). It must be an **explicit comma-separated origin list** in prod `.env.production` — e.g. `CORS_ORIGIN=https://admin.ai-budget.pl,https://ai-budget.pl`. Do **NOT** use `CORS_ORIGIN=*`: it becomes the array `["*"]`, which Express/Nest `cors` matches as a literal origin (not a wildcard), so the admin browser gets no `Access-Control-Allow-Origin` and login silently breaks (and `*` is invalid with `credentials:true`). Native mobile is unaffected (no `Origin` header). After changing it, force-recreate the `api` service (see env-var note above).

**Ops bot split (ABA-319).** `OPS_TELEGRAM_BOT_TOKEN`, `OPS_TELEGRAM_CHAT_ID` — a **separate** MiCode ops bot + channel. ALL operational Telegram alerts go here, NOT the assistant bot: `TelegramService` (the ops notifier in `modules/telegram/`, injected by auth/subscriptions/referrals/import-bank) reads these for new-registration / new-subscription / referral / request-a-bank alerts, and `uptime-check.yml`/`backup-db.yml`/`infra-watch.yml` use the same-named **GitHub Actions secrets** for downtime/backup/infra alerts. **No fallback** — if `OPS_*` is unset, ops alerts are skipped (never leak to the assistant bot). Optional `OPS_PROJECT_NAME` prefixes every message (`<b>[name]</b> ` in the API, `*[AI Budget]*` in workflows) so a shared MiCode ops channel aggregating multiple projects can tell them apart. Prereq: create the ops bot + channel, set `OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID` in `.env.production` (force-recreate `api`) AND as GitHub secrets.

**Log rotation (ABA-165, gap found in ABA-432).** `docker-compose.prod.yml` sets `logging` `json-file` `max-size: 10m` / `max-file: 3` on postgres/redis/api/admin (~30 MB/container) so logs can't fill the disk. **That covers only 4 of the 16 containers on the box.** Everything created outside compose has no limit — including **our own** `ai-budget-web-prod` and `ai-budget-app-prod` (hand-created on the VPS in ABA-213/ABA-269) and `shared-nginx`, whose json.log had reached **244 MB** by 2026-08-24. Recreating them with `--log-opt max-size=10m --log-opt max-file=3` is the fix and is **not yet done** (ABA-432); `shared-nginx` needs a window because it briefly interrupts every site on the box. Also left alone deliberately: **`/root/.gradle` 4.3 GB + `/opt/android-sdk` 2.9 GB** of Android toolchain on a server that only runs API/admin/nginx — mobile builds happen on EAS and GitHub runners, so it is almost certainly a leftover, but it may belong to another project.

**Backup and recovery rules** (from the retired `aba-devops-engineer`, ABA-971). At least one copy
lives off the VPS, encrypted, with the decryption key stored separately; retention is explicit and
pruned automatically; every mechanism ships with a runnable restore and is test-restored into a
scratch database before it is called working; failures — not successes — alert the ops bot; a
backup never locks the live DB. Scripts are idempotent (`set -euo pipefail`, absolute paths, no
prompts, safe to run twice), in the style of `scripts/deploy.sh`. Read the VPS state before changing
it — if `docker-compose.prod.yml` or `.env.production` there differs from the repo, surface it.

## Invariants

- **A migration must also work with the version before it** (ABA-1117): a rollback puts the old code back, never the old schema. Drop or rename a column only in a later release than the code that stopped using it.
- **`deploy.sh` names the new images `:latest` only after the migrations**, so a failed pull or migration leaves the running version as the one a restart would start. `scripts/test-deploy.sh` runs every failure path against a fake `docker`, in the quality gate.
- **The API answers through a deploy (ABA-1122).** `deploy.sh` runs `budget-api-standby`, a copy of the new version under the
  same network name (`budget-api-prod`, an alias in the compose file), waits 35 s for nginx to learn its address
  (`resolver … valid=30s`), restarts the main container, waits again and removes the copy. A copy that does not answer ends the
  deploy with the running version untouched. Skipped when the running version does not answer.
- **`API_STANDBY=true` means requests only** (`common/standby.ts`): no scheduler, no Telegram polling. Anything new that
  runs by itself at start-up and must not run twice checks `isStandby()`.
- **`proxy_connect_timeout 1s` in the server's `api.ai-budget.pl` block is part of this.** Without it a request sent to the address of the
  removed container hangs for up to a minute instead of going to the copy (rehearsed on 2026-12-31: about 80 of 2000 requests).
- **`:previous` changes only when the API or admin image does, and always for both** (ABA-1117). A deploy of settings alone would otherwise make it the running version, with nothing left to go back to.
- **On SIGTERM the API finishes its requests before it closes Prisma and Redis** (`common/http/graceful-shutdown.ts`). Nest's own shutdown hooks do it in the opposite order. Its limits (12 s + 4 s) stay below `stop_grace_period: 20s`.

- **The API's `lint` script passes `--fix`; CI runs `lint:check`.** A gate that rewrites its checkout passes on code that is wrong in the repository.
- **A spec never relies on `apps/api/.env`.** CI has none: a service that builds a client in its constructor (OpenAI) needs the spec to set the key itself. Such a spec passes on a developer machine and stops every deploy.
- **API tests in CI run with `--max-old-space-size=4096`, through `npm`, not `turbo`.** A suite that `require()`s shared-utils makes ts-jest type-check it, and the worker dies on Node 20's default 2 GB heap (reported as `terminated by another process: SIGTERM`). Node 22 locally has a larger default, so it does not reproduce there.
- **The API image builds from `apps/api/tsconfig.build.json`, which leaves out specs.** With them `nest build` needs over 2 GB, and Node 20 on the 4 GB VPS stops at about 1.9 GB, so the deploy dies before migrations. The web deploy is a separate workflow and still goes out, leaving a new web app on the old API.

## History

ABA-151 · ABA-163 · ABA-165 · ABA-317 · ABA-319 · ABA-432 · ABA-644 · ABA-751 · ABA-810 · ABA-1021 · ABA-1035.
