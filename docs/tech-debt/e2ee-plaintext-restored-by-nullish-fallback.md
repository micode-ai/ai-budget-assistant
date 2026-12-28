---
id: e2ee-plaintext-restored-by-nullish-fallback
title: 'Encrypted text fields are still sent in plaintext through a nullish fallback'
status: closed
priority: P1
module: 'apps/mobile'
created_at: 2026-12-28
orchestration_run: 2bbc927e-fac5-464f-b392-6331dd67608a
---

# Encrypted text fields are still sent in plaintext through a nullish fallback

## What's wrong
`encryptForSync` (`apps/mobile/src/services/encryptionMiddleware.ts`) removes each sensitive field from the plain payload by setting strings to `null` and numbers to `0`. The callers then build the request as `encPayload.description ?? expense.description`. `null ?? value` yields the original value, so every encrypted string (`description`, `notes`, `merchant`, `debtContactName`, `name`) goes to the server in plaintext next to its ciphertext. Numbers stay `0`. The pattern is in `expenseCreateAction.ts` (lines 208-256), `expenseSync.ts` (274-311), `incomeStore.ts` (443-608), `budgetSync.ts`, `budgetCrudActions.ts`, `projectStore.ts`, `tagStore.ts`, `categoryStore.ts` and `currencyExchangeActions.ts`.

Found by reading the code; not confirmed against stored rows.

## Why it matters
The setting tells the user "Encrypt your financial data so only you can read it". For expenses and incomes, whose DTOs accept the ciphertext, the API would store the readable text as well. Rows already written this way stay readable after the code is fixed.

## Proposed fix
- Add one helper that returns the field from the encrypted result when a payload was produced, and the original otherwise; never fall back on `null`.
- Decide what the server stores for required names (`name` is mandatory on several DTOs), for example a placeholder.
- Add a test asserting that no tier 1 field value appears in the request body of any create or push path.
- Check production for rows that have both `encryptedPayload` and readable text, and decide whether to blank them.

## Files involved
- `apps/mobile/src/services/encryptionMiddleware.ts`
- `apps/mobile/src/services/encryptionHelper.ts`
- `apps/mobile/src/stores/expenseCreateAction.ts`
- `apps/mobile/src/stores/expenseSync.ts`
- `apps/mobile/src/stores/incomeStore.ts`
- `apps/mobile/src/stores/budgetSync.ts`
- `apps/mobile/src/stores/budgetCrudActions.ts`
- `apps/mobile/src/stores/projectStore.ts`
- `apps/mobile/src/stores/currencyExchangeActions.ts`

## Progress

### 2026-12-28 — run b414091a-acaf-45e9-a744-90d6d1345f2d
Nothing of this finding is fixed yet. ABA-1063 made the budget, category, tag, project and wallet routes accept the ciphertext,
so for those entities the readable value now reaches the server next to it (before, the create answered 400).

Why it was not done together: it is not a one-line helper.
- Required names need a placeholder. The `child` entity already uses `enc:<clientId>`.
- Server code matches by name: tags are unique on `(accountId, name)`, categories on `(accountId, name, type)`,
  and budget allocations are resolved by category name. Placeholders must be unique and allocations must travel by id.
- A locked client pulls placeholders or nulls and would overwrite its local readable values; guard that first
  (`childStore.ts` has the pattern).

Remaining: the helper and the no-plaintext test; placeholders; the mobile update paths (they send no payload;
also check the expense and income update routes for stale ciphertext); `/sync/push` tag and project handlers;
check production for rows holding both, and ask the owner before blanking any.
Next step: a design in `docs/superpowers/specs/`.

### 2026-12-28 — run 2bbc927e-fac5-464f-b392-6331dd67608a
Done in ABA-1064: creates, retries and edits send no readable value beside the ciphertext; name
placeholders; category refs by id; locked-pull guard; `/sync/push` tag and project pruning; the
no-plaintext test. Design: `docs/superpowers/specs/2026-12-28-e2ee-no-plaintext-design.md`.

Remaining: the production check is done; cleaning up what it found waits for the owner's decision.
Coverage gaps that never went through the fallback are a separate finding,
`e2ee-locked-device-writes-plaintext`.
Next step: apply the owner's answer, then close this finding.

### 2026-12-28 — owner decision (same run)
The production cleanup was approved and applied; the check afterwards found no readable value beside
a ciphertext. Nothing of this finding remains.
