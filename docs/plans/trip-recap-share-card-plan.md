# Plan: trip-recap-share-card

Decisions (no live user, simplest default taken):
- **Privacy:** the recap carries GROUP figures only (total, per-person average, per-day, categories). No per-member amounts and no member names.
- **Multi-currency:** server converts to the trip account currency via `common/utils/fx.ts`; an amount with an unknown rate is excluded and `fxApproximate` is set.
- **Assembler is server-side and pure** (`trip-recap.util.ts`) — categories/FX/members live there; the app only formats.
- **Available** when `tripStatus` is `settling` or `archived` (the "ended" states). 
- **Push to all members: deferred** (needs a new notification type + 11-locale copy + gate). Follow-up, noted in the wiki page.
- **Desktop:** entry is on the shared settle-up screen (works at >=1024); `ShareImageCard.web` is a no-op so web falls back to a text share with a tagged link.

## Checklist
- [x] 1. Plan
- [x] 2. Contract `docs/contracts/trip-recap-share-card.md`
- [x] 3. shared-types `TripRecap`
- [x] 4. API: `trip-recap.util.ts` (+spec), `TripSettleUpService.getRecap`, `GET /accounts/:id/settle-up/recap`
- [x] 5. Mobile: `tripApi.getRecap`, `features/trip/tripRecap.ts` (card payload + text), `TripRecapShareCard`, entry row on settle-up screen
- [x] 6. i18n `tripRecap.*` x 11 locales
- [x] 7. Verify (jest, typecheck), wiki page + log, user docs, status -> building, commit
