# Plan: annual-vs-monthly hint for subscriptions (`subscription-annual-vs-monthly-hint`)

Run: b811e6e9-d935-42a4-9a09-ca242f718be1. Contract: `docs/contracts/subscription-annual-vs-monthly-hint.md`.

## Decisions (no live user; simplest option picked)
- **Device-side, no API, no migration** (like the overlap card ABA-943): the annual price is a hint, stored per account+subscription in MMKV. Avoids a Prisma migration, twin pairs, sync.
- Annual price is in the subscription's own currency (no separate currency field — a cross-currency saving would need FX and a hint should not be approximate).
- Only a **monthly** subscription gets the hint (the story); other cycles hide it.
- "Switch to annual" = existing `updateSubscription` (billingCycle `yearly`, amount = annual price). `nextRenewalDate` is left untouched: the current month is already paid, the annual charge starts at the next renewal. "Logs the change" is dropped: subscriptions have no audit trail, adding one is out of scope.
- Summary line threshold: total saving ≥ 10% of the yearly cost of the monthly plans involved, and > 0.
- Open questions left open: stored typical prices (go stale), trial suggestions, cash-flow forecast note.
- Detail screen is one route for phone and desktop, so desktop is covered by the same component.

## Tasks
- [x] Plan + contract
- [ ] `features/subscriptions/annualComparison.ts` pure maths + tests
- [ ] `annualHintStore.ts` (MMKV, per account)
- [ ] `AnnualPlanCard` on `[id].tsx` (field, toggle, figures, switch action, cancel-guide link)
- [ ] Summary line on `index.tsx`
- [ ] i18n `subscriptionManager.annual.*` x11
- [ ] user_docs x11 mention, wiki page + log, product-idea status
- [ ] typecheck, tests, commit
