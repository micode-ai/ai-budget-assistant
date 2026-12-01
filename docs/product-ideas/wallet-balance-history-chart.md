---
id: wallet-balance-history-chart
title: 'Wallet balance history sparkline'
status: building
priority: P2
created_at: 2026-06-15
jira_ticket:
orchestration_run: b1692278-42ec-4671-b4c2-55bf24c581b5
---

# Wallet balance history sparkline

## User story
As a user who actively manages savings across multiple currency wallets, I want to see how my total balance has changed over the last 30–90 days, so that I can confirm my net position is growing.

## Value hypothesis
The wallet screen (`app/wallet/index.tsx`) shows the current balance for each currency and a converted total, but there is no trend view. A user who diligently moves money from checking to savings has no visual feedback on whether their strategy is working. A simple sparkline over time — the same `InteractiveLineChart` pattern used in the portfolio analytics screen — would make the wallet feel alive rather than a static balance sheet.

## Sketch
- Add a `GET /wallet/balance-history?days=30` endpoint that returns daily snapshots: sum all `WalletBalance.currentBalance` adjustments (`balance_adjustments` or derive from `set-balance` history rows if we log them; otherwise compute from exchange + transfer events).
- Alternatively, since the API doesn't yet log historical balances: store a daily snapshot in Redis (a lightweight time-series — one key per account, `LPUSH wallet:history:{accountId} {ts}:{totalUSD}`), updated on every `set-balance` or exchange write.
- Mobile renders a small sparkline card at the top of the wallet screen (`InteractiveLineChart`, height ~80px, no axis labels) showing the last 30-day trend in the user's base currency.
- Color the line green (up) or red (down) based on first vs last point.
- Tapping the card could open a full-screen period selector (same `PERIODS` pattern as portfolio analytics).

## Open questions
- Is there already any balance audit/history trail in the Prisma schema, or would we need a new `wallet_balance_snapshots` table?
- Could we derive a crude history from the `wallet_set_balance` event log if we start logging it now, and accept that the chart only shows data from the feature-ship date onward?
- Net-worth-dashboard idea (`docs/product-ideas/net-worth-dashboard.md`) also mentions a sparkline — coordinate so the two don't duplicate each other.

## Cost estimate
2–3 days depending on whether a new history table is needed or we can derive from existing data.
