# Subscription cancel guides — "Cancel or manage" on a tracked subscription

*Hub: [api](../api.md) · Related: [subscription-manager](subscription-manager.md)*

## What this is

A button on the subscription detail screen that opens the service's own cancel/manage page, then asks
"Did you cancel?" when the user returns and marks the subscription inactive.

## Entry points

- `apps/mobile/src/features/subscriptions/cancelGuides.json` — curated catalog (~36 entries)
- `cancelGuides.ts` — `findCancelGuide`, `buildCancelTarget`; `useCancelGuide.ts` — open + return prompt
- `apps/mobile/app/subscriptions/[id].tsx` — the button (editors only, active subscriptions only)
- `scripts/cancel-guides-lint.mjs` + `.github/workflows/cancel-guides-audit.yml` (weekly, stale > 180 days)

## Invariants

- **Static data, no LLM.** An unknown service falls back to a web search, never a guessed URL.
- **Own page only, no affiliate or tracking parameters**; copy never endorses a service (the lint rejects `aff`/`ref=`/`utm_`).
- **"Cancelled" is `isActive = false`** through the existing update — a failed link open never marks anything.
- Short patterns (≤ 3 chars) match whole words only, so a wrong service's link is not shown.

## Known gaps

- No "saved per month" counter: cancel and pause are the same `isActive=false`; it needs a `cancelledAt` column.
- The pre-renewal push does not carry the URL (the API cannot import the mobile catalog); it opens the detail screen.
- No desktop-specific layout; the shared screen is used.
