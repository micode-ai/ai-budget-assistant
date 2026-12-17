# Stripe billing

## What this is

How the API talks to Stripe: SDK initialization, the webhook, tier gating and the trial. Prices and
the repricing runbook are on [subscription-pricing](subscription-pricing.md), the cancellation
lifecycle on [stripe-subscription-lifecycle](stripe-subscription-lifecycle.md), the in-app sheet on
[upgrade-paywall](upgrade-paywall.md), AI metering on [ai-engineering-conventions](ai-engineering-conventions.md).
Hub: [subscriptions](../subscriptions.md).

Harvested from the retired `aba-stripe-engineer` agent definition (ABA-971).

## Entry points

- `apps/api/src/modules/subscriptions/stripe-billing.service.ts` — checkout, portal,
  `constructWebhookEvent`, `handleWebhookEvent`
- `apps/api/src/modules/subscriptions/stripe-webhook.controller.ts` — `POST /webhooks/stripe`
- `apps/api/src/common/http/small-body-limit.ts` — `SMALL_BODY_PATHS`
- `apps/api/src/modules/subscriptions/guards/` — `SubscriptionTierGuard`, `AiUsageGuard`, `AccountLimitGuard`
- `apps/api/src/modules/subscriptions/trial-reminder.cron.ts`
- `apps/api/src/modules/referrals/referrals.service.ts`, `subscriptions/scripts/setup-stripe-products.ts`

## Key concepts

**Three Stripe instances.** `stripe-billing.service.ts`, `referrals.service.ts` and
`setup-stripe-products.ts` each construct the SDK with `apiVersion: '2026-01-28.clover'`, which must
match the `stripe` package in `package-lock.json`.

**Handled events.** `checkout.session.completed`, `customer.subscription.created`/`updated`/`deleted`,
`invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`. `invoice.paid` and
`invoice.payment_succeeded` both fire for one payment.

**Gates.** `SubscriptionTierGuard` + `@RequireTier('pro')` for a feature (403 `TIER_REQUIRED` with
`requiredTier`/`currentTier`), `AiUsageGuard` for AI metering, `AccountLimitGuard` for counts. The
AI-limit and account-limit 403s carry no `code`; the app detects them per call site.

## Invariants

- **Bump `apiVersion` in all three instances together with the `stripe` package.** A mismatch
  compiles and fails at runtime.
- **A missing `STRIPE_SECRET_KEY` disables Stripe paths, never fails boot** — the API must still serve
  free-tier users.
- **The webhook verifies over the raw body.** There is no global raw-body parser: `req.rawBody` exists
  only for routes in `SMALL_BODY_PATHS`, so a new webhook path must be added there or every signature
  check fails with 400. A failed check throws `BadRequestException` and never falls through to
  processing; never bypass it "to debug".
- **Handlers are state-based.** Stripe retries and there is no `event.id` dedup, so every handler
  derives its outcome from the subscription's current state and is safe to run twice. A new event
  goes in `StripeBillingService.handleWebhookEvent`.
- **The webhook is the only source of truth for a tier.** The app never marks a user upgraded
  optimistically; after checkout it refreshes once.
- **Tier checks are guards, never inline business logic**, and every denial has a paywall path in
  the app.
- **No live keys in code** — `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (the HMAC key, distinct from
  the API secret) and the publishable key come from env only.
- **Test webhooks with the Stripe CLI** (`stripe listen --forward-to localhost:3000/api/v1/webhooks/stripe`),
  never by driving real subscription state in production Stripe.
- **One trial-reminder path** — `trial-reminder.cron.ts` (daily 10:00, trials ending in 3 or 1 days).
  A cron runs without request guards; confirm any `user.notify*` field it reads exists in the schema.
- **Pricing and limit changes need explicit human approval** in the PR.

## History

ABA-971 — page created when the role agents were retired.
