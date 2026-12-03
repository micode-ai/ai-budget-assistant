# Trip recap share card

*Hub: [api](../api.md) · related: [trip-wallet](trip-wallet.md), [share-image-card](share-image-card.md)*

## What this is

Once a trip wallet has ended (`tripStatus` `settling` or `archived`), any member can share a recap
image: total, per person, per person per day, biggest day and top three categories.

## Entry points

- `apps/api/src/modules/trip-settle-up/trip-recap.util.ts` — pure `buildTripRecap`
- `TripSettleUpService.getRecap`, `GET /accounts/:id/settle-up/recap`
- `apps/mobile/src/features/trip/tripRecap.ts` — card lines and the text fallback
- `apps/mobile/src/components/trip/TripRecapShareCard.tsx` (thin `ShareImageCard` wrapper) and `TripRecapEntry.tsx` (the row on the settle-up screen, including the "all settled" state)

## Invariants

**Group figures only.** The recap carries no member name and no per-member amount — the card is posted
in a group chat and to people outside it. Do not add a per-person breakdown without revisiting that.

**Currency is the trip account's, converted through `common/utils/fx.ts`.** An amount with an unknown
rate is excluded and flags `fxApproximate` (the footer then says so); it is never summed unconverted.

**Planned and deleted expenses never count.** `isPlanned: false, isDeleted: false`.

**`accountId` comes from `req.accountId`**, never the `:id` path param; `recap` is declared before the `:txnId` routes.

**Web has no image share** (`ShareImageCard.web` resolves `false`), so the row falls back to a text share
with the tagged link `playLinkFor('share-image', 'trip-recap')`. Desktop uses the same settle-up screen.

## Known gaps

- The push to all members when a trip ends is not built (needs a notification type, its gate and 11-locale copy).
- No referral code in the link beyond the standard tagged share link.
- E2EE trip accounts: category names are read as stored; not specially handled.

## History

[ABA-901](https://github.com/micode-ai/ai-budget-assistant/issues/941) — the feature.
