# Wishlist with a cooling-off timer

**Status:** backend and app client in code (ABA-903). Still pending: a chat tool and a preference toggle.
Code: API `apps/api/src/modules/wishlist/`; entity `packages/shared-types/src/entities/wishlist.ts`;
app `apps/mobile/app/wishlist.tsx`, `apps/mobile/src/components/wishlist/`, `apps/mobile/src/features/wishlist/`,
`apps/mobile/src/stores/wishlistStore.ts`, `apps/mobile/src/services/wishlist.api.ts`.

## What it is
A personal "things I want" list. Each item has a price and a wait (24h / 7d / 30d / custom). While it waits,
`GET /wishlist` attaches the Safe-to-Spend affordability verdict (`docs/wiki/features/safe-to-spend.md`). When the wait ends an
hourly cron flips it to READY and sends one push. Buy / Drop resolve it; Drop feeds "Saved by waiting".

## In the app
- **Entry point:** the Analytics tab's discovery row (`components/analytics/discoveryItems.ts`, shared by the phone strip and
  the desktop `DiscoveryRow`), beside the Scenario Simulator and Net worth. Route `/wishlist`, header registered in
  `app/_layout.tsx`.
- **Layouts:** `WishlistView.tsx` (native → phone) and `WishlistView.web.tsx` (decides on `useIsDesktopWeb`); both call
  `useWishlistScreen` above the split. Phone: add form behind a button, "Ready to decide" above "Waiting", then the saved card.
  Desktop: three tiles, the lists as the focus column, and a 320px rail with the always-open add form and the saved card.
- **Store:** `wishlistStore` is online-only (no SQLite mirror), reset from `accountStore`'s `clearAccountScopedCaches`.
  Writes and loads that land after an account switch are dropped.
- **Countdown:** `features/wishlist/wishlistDisplay.ts` (pure, tested). A WAITING row past `remindAt` is shown as ready —
  the cron only runs hourly.
- **Push:** `wishlist_ready` carries `wishlistItemId` and `accountId`; the tap switches to that account (as `chat_mention`
  does) and opens `/wishlist` — the list is stored per account, so without the switch a ready item from another account
  would be missing from the list that opens. Pushes sent before `accountId` was added open the current account's list.
- **Viewer:** the API blocks viewer writes, so the add form and Buy / Drop / Delete are hidden when `canEdit()` is false.

## Invariants
- New table, **not** `isPlanned` expenses: planned rows have no wait/decision lifecycle and must never count as spend.
- Personal: scoped by `accountId` AND `userId`, even in a shared account.
- "Saved by waiting" is a per-currency **estimate** (sum of dropped prices) — never present it as money actually saved, never FX-sum it.
  The app prefixes each amount with "≈" and states "an estimate" in every locale.
- `buy` creates no expense; the client marks the item bought, then opens `/expense/new` prefilled with
  amount, name and currency. Nothing is booked unless the user saves that form.
- The verdict line is neutral copy in one colour — it informs, it never tells the user what to do.
- A failed first load shows an error with Retry, never the empty state; a failed refetch keeps the list on screen.
- The cron uses a CAS on `WAITING`, and paginates with `paginateById`.
- A verdict failure degrades to `affordability: null`, never to a hidden item.

## Known gaps
- `GET /wishlist` returns only open items plus the dropped totals, so "decided" in the app is the saved-by-waiting card,
  not a list of bought / dropped items.
- No telemetry flow (`TelemetryFlow` must match the API validator's allow-list).
