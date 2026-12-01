# Plan: Emergency fund runway (ABA-880)

Idea: `docs/product-ideas/emergency-fund-runway-widget.md`. Contract: `docs/contracts/emergency-fund-runway.md`.

Decisions (no live user, simplest path taken):
- Computed on the device only; no API route, no migration. The "API/shared pair" in the sketch is dropped because nothing server-side consumes it.
- Liquid balance = the current account's whole wallet (all currencies converted). A per-account "savings" flag is deferred.
- Spend = all non-deleted, non-planned, non-debt, non-split-receivable expenses; category flags deferred.
- Not wired into the Financial Health Score yet.

- [x] Pure util `computeEmergencyRunway` in shared-utils
- [x] Unit tests (`emergencyRunway.test.ts`)
- [x] Hook `useEmergencyRunway`
- [x] `EmergencyRunwayCard` (expand = breakdown, create 3/6-month goal)
- [x] Home widget key `emergencyRunway` + settings label; card atop Goals screen
- [x] i18n in 11 locales
- [x] Wiki page, log line, user docs
- [ ] Follow-ups: savings flag, essential-category flag, feed the Health Score
