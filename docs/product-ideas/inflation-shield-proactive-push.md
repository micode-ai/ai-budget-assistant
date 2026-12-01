---
id: inflation-shield-proactive-push
title: 'Proactive push when the Inflation Shield finds a new stock-up opportunity'
status: shipped
priority: P2
created_at: 2026-07-21
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/371
orchestration_run: dba8bbb6-75b8-4905-bf38-0b43f9643fe4
---

# Proactive push when the Inflation Shield finds a new stock-up opportunity

## User story
As a user who tracks groceries via receipt scanning, I want to be notified when the Inflation Shield detects that a product I regularly buy is about to rise in price, so that I can stock up before the increase instead of discovering it only if I happen to open the app.

## Value hypothesis
The Inflation Shield (`modules/insights/inflation-shield.service.ts`) is a fully-built, free, deterministic engine that forecasts price trends and recommends what to stock up on — but it is entirely **pull-based**: the user only sees a recommendation if they open `app/inflation-shield/index.tsx`. A feature whose entire value proposition is "act before the price rises" loses most of its value if the user has to remember to check it. This gap is explicitly called out as a deferred follow-up in the existing implementation notes ("proactive push (`notifyInflationShield` + `inflation-shield.cron.ts` + `notification-i18n`×9)") — the engine, the widget, and the notification-preference plumbing pattern all already exist for nearly identical features (`shopping_reminder`/`shopping_deal`, `subscription_renewal`), so this is largely wiring rather than new invention. Getting the timing right (before the price rises, not after) is a strong differentiator no competitor grocery-tracking app offers.

## Sketch
- New daily cron `inflation-shield-notify.cron.ts` (mirrors `shopping-reminder.cron.ts`) that calls `assembleShield` per account and pushes the single highest-`projectedSaving` stock-up recommendation that the user hasn't been notified about yet.
- New `User.notifyInflationShield Boolean @default(true)` column + toggle in `settings/notifications.tsx`, following the exact pattern of `notifyShoppingReminders`.
- Reuse the existing `shopping_notification_log`-style dedup ledger (or a new small table) keyed by `(accountId, canonicalName, periodMonth)` so the same recommendation doesn't re-fire every day — the shopping-list cron's ABA-350 dedup fix is the template to copy, not reinvent.
- Push deep-links to `/inflation-shield`.
- `notification-i18n.ts` gains `inflationShieldTitle`/`inflationShieldBody` in all 9 languages.

## Open questions
- Should the push include the estimated saving amount, or keep it generic to avoid overpromising given `projectedSaving` is already a conservative half-estimate?
- Cadence: daily check but at most one push per product per detected rise — is a per-account daily cap needed like the shopping cron's soft floor?
- Does this compete for attention with the existing `shopping_deal` push on the same day — should they be merged into one "shopping intelligence" notification if both fire?

## Cost estimate
3–4 days: cron + dedup table/logic + preference column + toggle UI + i18n, closely modeled on the already-shipped shopping-reminder cron.
