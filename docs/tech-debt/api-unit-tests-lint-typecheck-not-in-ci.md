---
id: api-unit-tests-lint-typecheck-not-in-ci
title: 'No CI workflow runs API unit tests, lint or typecheck before the production deploy'
status: closed
priority: P1
module: '.github/workflows'
created_at: 2026-12-24
orchestration_run: c7209ff1-ba19-4be0-bfbf-ae61855dc6ef
---

# No CI workflow runs API unit tests, lint or typecheck before the production deploy

## What's wrong
`.github/workflows/mobile-quality.yml` runs lint, typecheck and tests for `@budget/mobile` only. `.github/workflows/deploy.yml` deploys `apps/api` and `apps/admin` on every push to `development` after two guard scripts (shared-utils imports, hoisted dependencies), with no `jest`, `eslint` or `tsc --noEmit` step. Nothing else in `.github/workflows/` runs them. This is separate from the dropped e2e item (`api-e2e-suites-not-run-in-ci.md`): unit tests need no database or Redis.

## Why it matters
The API has a large spec suite that only protects production when someone remembers to run it. A push that breaks a spec, including guard specs such as `openai-call-params.spec.ts`, still deploys. The Docker build compiles the sources but does not run specs, and the health check only shows that the process started.

## Proposed fix
- Add `api-quality.yml`, mirroring `mobile-quality.yml`: `npm ci`, `prisma generate`, then `turbo typecheck` and `turbo test` for the API (and `inbound-mail`, which has both scripts).
- Make the deploy job depend on it (`needs:` through a reusable workflow) once it is green.
- Add lint in check mode: the API `lint` script passes `--fix`, which would hide problems in CI.
- Include admin `typecheck` and `lint` in the same workflow.

## Files involved
- `.github/workflows/deploy.yml`
- `.github/workflows/mobile-quality.yml`
- `apps/api/package.json`

## Progress

### 2026-12-24 — run c7209ff1-ba19-4be0-bfbf-ae61855dc6ef

Fixed in ABA-1021 (issue #1064): `api-quality.yml`, `deploy.yml` needs it, lint in check mode, existing lint errors fixed. Verified on a clean Linux clone; the first run inside GitHub Actions happens on the next push.
