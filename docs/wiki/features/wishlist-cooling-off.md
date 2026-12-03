# Wishlist with a cooling-off timer

**Status:** backend live in code (not yet deployed/announced); client, chat tool and preference toggle pending.
Code: `apps/api/src/modules/wishlist/`; entity `packages/shared-types/src/entities/wishlist.ts`.

## What it is
A personal "things I want" list. Each item has a price and a wait (24h / 7d / 30d / custom). While it waits,
`GET /wishlist` attaches the Safe-to-Spend affordability verdict (`docs/wiki/features/safe-to-spend.md`). When the wait ends an
hourly cron flips it to READY and sends one push. Buy / Drop resolve it; Drop feeds "Saved by waiting".

## Invariants
- New table, **not** `isPlanned` expenses: planned rows have no wait/decision lifecycle and must never count as spend.
- Personal: scoped by `accountId` AND `userId`, even in a shared account.
- "Saved by waiting" is a per-currency **estimate** (sum of dropped prices) — never present it as money actually saved, never FX-sum it.
- `buy` creates no expense; the client prefills the normal expense form.
- The cron uses a CAS on `WAITING`, and paginates with `paginateById`.
- A verdict failure degrades to `affordability: null`, never to a hidden item.
