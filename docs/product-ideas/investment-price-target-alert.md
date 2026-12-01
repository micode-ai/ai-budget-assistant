---
id: investment-price-target-alert
title: 'Price target alerts for investment holdings, mirroring the exchange-rate watch'
status: dropped
priority: P2
created_at: 2026-09-26
jira_ticket:
---

# Price target alerts for investment holdings, mirroring the exchange-rate watch

## User story
As someone tracking a stock, ETF or crypto holding in the Investments tab,
I want to set a target price and get a push notification when it's hit,
so that I don't have to keep opening the app to check whether it's time
to buy more or take profit.

## Value hypothesis
The app already has the exact feature for a different domain —
"exchange-rate watch alerts" (a personal, per-user "notify me when this
pair hits my target" watch, with an hourly cron grouping watches by base
currency against the existing `ExchangeRateService`). Investments already
fetch live quotes from Twelve Data (`twelve-data.service.ts`) to show
portfolio value, so the hard "where do live prices come from" problem is
already solved for this domain too — nothing currently *acts* on a price
crossing a threshold, though. Today the only way to notice a holding
crossed a level you care about is to open the app and look, which is the
same gap the exchange-rate feature closed for currency pairs. Investors
in particular tend to have specific numbers in mind ("I'll add more if it
drops under X" / "I'll trim if it clears Y") and currently have to track
that themselves outside the app.

## Sketch
- New `InvestmentPriceAlert` row: `userId`, `holdingId` (or ticker +
  market, so it survives a holding being deleted/re-added), `targetPrice`,
  `direction` (`above`/`below`), `isActive`.
- `POST/GET/DELETE /investments/price-alerts` — simple CRUD, scoped to the
  account like everything else in this module.
- A cron (hourly, or piggybacking on whatever cadence already refreshes
  portfolio quotes) checks active alerts against the latest fetched price
  per ticker and fires a push when crossed — same one-shot pattern as the
  exchange-rate watch: mark inactive *before* sending, roll back on send
  failure, since a lost push must not silently and permanently lose the
  alert.
- Mobile: a "Set alert" action on the holding detail screen
  (`app/investment/[holdingId].tsx`), a small list of active alerts on
  that same screen, and a new notification type wired into the existing
  push pipeline + a `notifyInvestmentAlerts` preference toggle in
  `app/settings/notifications.tsx`.
- Reuses the Twelve Data quotes already being fetched for portfolio
  value — no new external API calls beyond what already runs.

## Open questions
- Batch all tickers into one Twelve Data call per cron run (it likely
  supports multi-symbol quotes) rather than one call per alert, to avoid
  linear API cost as alert count grows.
- Should this be free or Pro-gated? Investment tracking itself is core
  (not currently paywalled per the CLAUDE.md monetization notes), so
  probably free to match.
- One alert per holding, or allow several (e.g. both a "buy more below X"
  and "take profit above Y" on the same holding)?

## Cost estimate
3–4 days: schema + migration, CRUD endpoints, the cron check (batched
quote lookup + fire/rollback), and the mobile alert-creation UI + one new
notification type.
