---
id: currency-exchange-rate-alert
title: 'Notify me when a currency-exchange rate I''m watching hits my target'
status: building
priority: P3
created_at: 2026-09-02
jira_ticket: ABA-474
orchestration_run: a3b05b50-7ef6-4566-9ced-09cfc2ae4f9a
---

# Notify me when a currency-exchange rate I'm watching hits my target

## User story
As a user who occasionally moves money between currencies in my wallet (e.g. converting USD savings to PLN, or EUR before a trip), I want to say "tell me when EUR/PLN goes above 4.35" and get a push when it does, so that I can time my currency exchange for a better rate instead of checking manually every day.

## Value hypothesis
The app already fetches live FX rates constantly (`getRatesSafe`/`convertAmount`, the shared `common/utils/fx.ts` helper used by Safe-to-Spend, Wrapped, Fat Finder, reports, and the wallet's own Currency Exchange feature) and already lets a user record a currency exchange transaction (`CurrencyExchange` model, `wallet/exchange/*` screens). What's missing is the *waiting* step: today a user who wants to convert PLN to EUR "when the rate is good" has to remember to open the app and check the wallet screen daily, which most people simply won't do — so they either convert at a mediocre rate out of impatience or forget entirely. A simple rate-watch alert turns an already-live data feed the app is fetching anyway into a proactive, low-effort feature, and it plugs directly into an existing action (the Currency Exchange screen) rather than requiring a new one.

## Sketch
- On the Wallet → Currency Exchange screen, add a small "Notify me" affordance next to the live rate: pick a currency pair (defaults to the pair the user is about to convert), a target rate, and a direction (above / below).
- New lightweight table (`exchange_rate_watches`: userId, fromCurrency, toCurrency, targetRate, direction, isActive) — small migration, no relation to any other domain table.
- A daily (or a few-times-daily) cron reuses the same rate provider already wired for `getRatesSafe`, checks active watches, and fires a push (`rate_watch_hit`, gated by a per-type notification preference like every other push type) the first time the condition is met, then deactivates that watch (one-shot, not repeating, to avoid spamming once a threshold is crossed and hovers near it).
- Tapping the push deep-links straight to the Currency Exchange screen with the pair prefilled, so the user can act on it in one tap.
- Manage watches from a small list on the same screen ("Your rate alerts") with a delete/cancel action.

## Open questions
- How often can the rate provider realistically be polled without hitting cost/rate limits — does this need to piggyback on an existing cron cadence rather than running its own, more frequent one?
- Is a one-shot alert (fires once, then done) the right model, or should some users want a recurring "still above X" daily digest instead?
- Is this valuable enough outside of the trip/relocation use case to justify a dedicated table and cron, or should it start as a manual "check back" reminder (a local notification, no server watch) for a cheaper v1?

## Cost estimate
4–5 days for the full server-backed version (migration, cron, push type, UI); 1–2 days for a stripped-down client-only "remind me to check in N days" version with no live rate-crossing detection.
