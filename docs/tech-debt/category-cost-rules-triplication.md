---
id: category-cost-rules-triplication
title: 'Vehicle, pet and child category rules repeat the same engine and cron'
status: closed
priority: P3
module: 'apps/api'
created_at: 2026-12-26
orchestration_run: bf418a45-5b6e-4abe-8f43-637084a1467c
---

# Vehicle, pet and child category rules repeat the same engine and cron

## What's wrong
`vehicles/vehicle-cost-rules.util.ts` and `pets/pet-cost-rules.util.ts` are near line-for-line copies: parse the JSON rules, map category to owner (oldest wins), release stale rows, then upsert attributed rows. `children/child-category-rules.util.ts` follows the same release-then-attribute shape, with shares and soft delete. Each has its own near-identical daily cron (`*-rules.cron.ts`).

## Why it matters
A fix to what counts as an eligible expense (planned, split receivable, deleted) has to be made three times, and missing one gives different totals per feature. The next entity with a category rule would be a fourth copy.

## Proposed fix
- Extract the shared expense eligibility filter into one helper used by all three.
- Make one generic engine for the vehicle and pet case, parameterised by the cost delegate, the owner key and extra exclusions (`fuelLog` for vehicles).
- Keep the child rules separate where shares and tombstones differ.
- Run the three catch-ups from one cron.

## Files involved
- `apps/api/src/modules/vehicles/vehicle-cost-rules.util.ts`
- `apps/api/src/modules/pets/pet-cost-rules.util.ts`
- `apps/api/src/modules/children/child-category-rules.util.ts`
- `apps/api/src/modules/vehicles/vehicle-cost-rules.cron.ts`
- `apps/api/src/modules/pets/pet-cost-rules.cron.ts`
- `apps/api/src/modules/children/child-category-rules.cron.ts`

## Resolution

2026-12-27, run bf418a45-5b6e-4abe-8f43-637084a1467c, ABA-1057: shared eligibility filter, one vehicle/pet engine, one cron.
