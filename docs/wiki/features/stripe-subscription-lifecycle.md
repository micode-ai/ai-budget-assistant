# Stripe subscription lifecycle — webhooks, cancellation, ops alerts

## What this is
How a Stripe subscription's state reaches our `Subscription` row, and what the ops channel and
the admin panel are told along the way: checkout, trial, cancellation in the Stripe portal, and the
final drop to Free.

## Entry points
- `apps/api/src/modules/subscriptions/stripe-billing.service.ts`: `handleWebhookEvent`,
  `handleSubscriptionUpdated`, `handleSubscriptionDeleted`, `notifyOpsCancellation`
- `apps/api/src/modules/telegram/telegram.service.ts`: `notifyNewSubscription`,
  `notifySubscriptionCancellation` (ops bot, not the assistant bot)
- `apps/api/src/modules/admin/admin.service.ts` `getUsers`, and `apps/admin/src/components/common/tier-badge.tsx`
- Tests: `stripe-billing.service.spec.ts` (`ops cancellation alerts`)

## Key concepts
- **Cancelling is not ending.** A cancellation in the Stripe portal is "at period end" by default.
  Stripe sends `customer.subscription.updated` with `cancel_at_period_end: true`, or with a
  `cancel_at` timestamp in newer portal flows, while `status` stays `active`/`trialing`. The user
  keeps the paid tier until the period or trial ends. Only then does `customer.subscription.deleted`
  arrive and `handleSubscriptionDeleted` set `tier: 'free', status: 'canceled'`. We store "scheduled
  to cancel" as `Subscription.cancelAtPeriodEnd = cancel_at_period_end || cancel_at != null`.
- **Ops alerts** (ABA-952) go through the ops bot on these transitions:
  - new paid tier or tier change: `notifyNewSubscription`
  - stored `cancelAtPeriodEnd` false→true: `cancel_scheduled`, with the keeps-access-until date
    (`cancel_at`, else the item's `current_period_end`)
  - true→false: `cancel_reverted`
  - `subscription.deleted` of a paid row: `ended`

  Each alert says whether it was a trial.
- **Admin**: the users list returns `cancelAtPeriodEnd`/`currentPeriodEnd`/`trialEnd` (the Stripe
  id is still stripped) and `TierBadge` shows a red "Cancels <date>" badge next to the tier. The user
  detail page also has an explanation box.

## Invariants
- **Alert on the transition, never on the state.** Stripe re-sends `subscription.updated` for
  unrelated changes (invoice, payment method, trial→active). Comparing against the stored
  `cancelAtPeriodEnd` is what stops the channel from repeating "cancelled" on every one.
- **Do not drop the tier at cancel time.** The user paid for the period or is inside the trial they
  were promised. Free is set only by `subscription.deleted`.
- **Ops alerts never throw into the webhook.** `notifyOpsCancellation` is fire-and-forget and
  swallows its own errors. A failing webhook makes Stripe retry and re-apply the update.
- User name and email are HTML-escaped in the cancellation alert, because the ops message uses
  Telegram HTML parse mode.

## Known gaps
- Revenue churn in the investor metrics is still `null` (see [admin-revenue-metrics](admin-revenue-metrics.md)).
  The `cancelAtPeriodEnd` transition is now visible, but no event is stored to count it from.
- Our code cannot check whether the production webhook endpoint is subscribed to
  `customer.subscription.updated`/`.deleted`. If alerts are missing after this change, check the
  endpoint's event list in the Stripe Dashboard first.

## History
- ABA-824: `StripeBillingService` split out of `SubscriptionsService`.
- [ABA-952](https://github.com/micode-ai/ai-budget-assistant/issues/992): cancellations reached
  neither the ops channel nor the admin panel. A portal-cancelled user read as plain Pro until the
  period end. Added the three cancellation alerts and the admin "Cancels" badge.
