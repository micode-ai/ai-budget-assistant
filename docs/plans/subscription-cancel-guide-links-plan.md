# Plan: subscription-cancel-guide-links

Decisions (non-interactive run, simplest path chosen):
- Catalog is static JSON in `apps/mobile/src/features/subscriptions/cancelGuides.json` (mobile is the only consumer; API cannot import shared-utils runtime values anyway).
- No migration: "cancelled" = existing `isActive=false` via `updateSubscription`. The "saved per month" counter is a follow-up (needs a `cancelledAt` column to tell cancel from pause).
- Pre-renewal push: no catalog in API; the push already opens the detail screen, where the button lives.
- Unknown service falls back to a web search "how to cancel <name> subscription". Own-page links only, no affiliate links.

- [x] 1. Plan
- [x] 2. Contract `docs/contracts/subscription-cancel-guides.md`
- [x] 3. Catalog JSON (~35 entries) + `cancelGuides.ts` matcher + jest test
- [x] 4. Detail screen button + "Did you cancel?" prompt on return
- [x] 5. i18n 11 locales
- [x] 6. `scripts/cancel-guides-lint.mjs` (stale >180d, bad URLs) + weekly workflow
- [x] 7. Wiki page, log line, product-idea status -> building, finish-aba-task, commit
