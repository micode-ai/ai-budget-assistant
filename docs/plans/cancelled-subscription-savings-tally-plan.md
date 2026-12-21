# Plan: Savings tally for cancelled subscriptions

Idea: `docs/product-ideas/cancelled-subscription-savings-tally.md`

## Findings
- A "cancelled" state already exists: `UserSubscription.isActive=false` (the cancel guide prompt marks it inactive). Rows are kept, the renewal cron skips them, spend totals never read them. Only the end date is missing → one nullable column, no sync work (subscriptions are server-only, not in SQLite).
- Decision: sum savings only within ONE currency (existing convention on this screen: never an unconverted sum). Display currency is preferred, else the largest group.
- Decision: gamification badge and "resubscribe by a new charge" auto-detection are out of the main path (follow-ups). Manual re-activation clears `cancelledAt`, which removes the row from the tally.

## Checklist
- [x] 1. Plan
- [x] 2. Contract `docs/contracts/cancelled-subscription-savings-tally.md`
- [x] 3. Prisma `cancelledAt` + migration
- [x] 4. API: set/clear `cancelledAt` on `isActive` transitions, map it, DTO field
- [x] 5. shared-types `cancelledAt`
- [x] 6. Mobile pure module `cancelledSavings.ts` + tests
- [x] 7. Mobile UI: savings card + "Cancelled" section header (11 locales)
- [x] 8. API spec
- [x] 9. Wiki page update, log line, user_docs
- [x] 10. frontmatter `status: building`
