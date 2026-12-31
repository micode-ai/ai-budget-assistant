# Upgrade paywall and tier gating

*Hub: [subscriptions](../subscriptions.md) · related: [subscription-pricing](subscription-pricing.md)*

## What this is

How a free user meets a Pro feature: the API refuses with a structured `TIER_REQUIRED` 403 (or the
monthly AI-limit 403), and the app opens one shared upgrade sheet that starts Stripe checkout. Also
the trial limits and reminders around it.

## Entry points

- `apps/api/src/modules/subscriptions/guards/subscription-tier.guard.ts` — `SubscriptionTierGuard`
  (`TIER_HIERARCHY` ranking); `decorators/require-tier.decorator.ts` — `@RequireTier('pro' | 'business')`
- `apps/api/src/modules/subscriptions/subscriptions.service.ts` — `getOrCreateSubscription`,
  `TRIAL_REQUEST_LIMITS`, the AI-usage accounting
- `apps/api/src/modules/subscriptions/trial-reminder.cron.ts` — T-3 and T-1 trial reminders
  (push + email, `trialReminderIn3*` and siblings in `notification-i18n`)
- `apps/mobile/src/stores/upgradeStore.ts` — `visible`/`feature`/`requiredTier`, `show()`/`hide()`
- `apps/mobile/src/components/UpgradeGate.tsx` — the one modal, mounted once in `app/_layout.tsx`
- `apps/mobile/src/components/Paywall.tsx` — the sheet's body: plan, prices, trial badge, checkout
- `apps/mobile/app/subscription.tsx` — the full plans screen; `app/welcome.tsx` — plans after sign-up
- `apps/mobile/src/features/plans/` — `planFeatures.ts` (`PLAN_FEATURES`, `yearlyDiscountPercent`) and
  `openBilling.ts`, shared by all three surfaces

## Key concepts

**Server side.** `@RequireTier('pro')` + `SubscriptionTierGuard` gate the paid endpoints; a higher
tier passes by numeric ranking, so Business satisfies Pro. A refusal throws
`{ message, requiredTier, currentTier, code: 'TIER_REQUIRED' }`. `grep -rn "@RequireTier(" apps/api/src`
for the current list — it includes `GET /insights/ai-charts`, `POST /insights/story`,
`POST /insights/fat-finder`, `POST /insights/real-salary/brief`, `POST /price-history/basket` and the
community-price reads.

**Client side.** There is no global interceptor: each caller that can receive the 403 calls
`useUpgradeStore.getState().show(featureText, tier)` itself — the AI chat monthly limit in
`chatStore.sendMessage`, Spending Story, Fat Finder, Analytics AI insights (where
`AiInsightsSection`'s `proGated` prop also renders a compact "Pro" lock), the member-invite limit in
`account/invite.tsx`, imports, the shopping list and others (`grep -rn "useUpgradeStore"`).
`UpgradeGate` renders `Paywall`, which loads plans, calls `subscriptionStore.createCheckout` and
opens the returned Stripe URL.

**Trial.** A trialing user's monthly AI limit comes from `TRIAL_REQUEST_LIMITS` (free trial: 50),
and `trial-reminder.cron` warns three days and one day before the trial ends.

## Invariants

**Plans are bought on the web build only ([ABA-1123](https://github.com/micode-ai/ai-budget-assistant/issues/1166)).** `canPurchaseHere()` in
`features/plans/purchasePlatform.ts` is false in the native app. There the sheet, the plans screen and
the welcome screen show no price, no trial offer, no checkout and no customer portal, only
`PlansOnWebsiteNote`: plain text naming the website. Google Play allows an app without Play Billing to
say that ([policy FAQ](https://support.google.com/googleplay/android-developer/answer/10281818)), but
not to link to a page that leads to a payment. So never make the note a link, a button or a copy
action. E-mail may link to the plans page, the app may not.

**Stripe returns the browser to `/subscription` on the same origin**, in the same tab. The old
`budget://` return had nothing to open on a computer. `?checkout=success` re-reads the plan a few times,
because the webhook can land later, and then leaves the address bar, or a reload would repeat the
message; the note re-reads it when the native app comes back to the front.
`GET /subscriptions/redirect` stays for app versions released before this.

**One modal, mounted once.** Features call `show()`; none mounts its own paywall. Duplicated
per-screen modals are what this replaced.

**A hot-path `upsert` on a unique key must catch P2002 and re-fetch (ABA-314).**
`getOrCreateSubscription` is the funnel for `getCurrent`, `getUsageStats` and every AI-limit check;
Prisma's `upsert` is not atomic, so a new user's parallel startup requests could both INSERT and one
crash `GET /subscriptions/usage` with P2002 on `userId`. It now catches P2002 and `findUnique`s the
row the concurrent request created. The same pattern applies to any such `upsert` in the codebase.

**Plan bullets come from local i18n**, `subscription.features.*`, never from the English
`features[]` strings `getPlans()` returns — those are not translated.

**A plan bullet names only what a free user cannot do ([ABA-1103](https://github.com/micode-ai/ai-budget-assistant/issues/1146)).** Each `PLAN_FEATURES`
entry is backed by a server gate. Anomaly detection and unlimited currencies were sold as Pro while
every user had them. PDF import is worded as AI import, because the Erste and Alior PDF parsers are free.

**A billing page opens through `openBilling`.** It shows an alert when the session or the page fails
and returns null, so a caller cannot treat the failure as a finished checkout.

**Keep `user_docs/*/12-subscription.md` in sync** with what is gated: Story, Fat Finder and AI
insights were free before this and became Pro-only, which is a positioning change users read about.

**One Stripe subscription per user.** `createCheckoutSession` refuses (400 `ALREADY_SUBSCRIBED`) while
one is `active`, `trialing`, `past_due` or `paused`; it used to check `active` only, so a Pro trial could
be joined by a second, separately billed Business subscription. `openBilling` shows that refusal in
words. There is no plan switch in the app: the user cancels the current plan first.

**Signed out, `/subscription` asks to sign in** instead of showing the store defaults as a Free plan.
`plansAfterSignIn` and `useOAuthConsentResume` bring the visitor back to it; a consent request wins.

**The free plan has two members per account, the owner included ([ABA-1125](https://github.com/micode-ai/ai-budget-assistant/issues/1168)).** `MEMBER_LIMITS` lives in
`usage-tracking.service.ts` (and a copy in the app's `subscriptionStore.ts`): 2 / 5 / unlimited, by the
plan of the account's owner. See [invite-by-search](invite-by-search.md) for where it is enforced.

## Known gaps

- A purchase started from the phone is not measurable: `plans_*` and `paywall` report `started` on native, and
  the checkout happens later in a browser.
- Because each caller opts in, a new tier-gated endpoint shows the user a generic error until its
  caller is taught to call `show()`.

## History

ABA-265/266 (shared paywall, tier gating) · ABA-314 (the P2002 upsert race) ·
ABA-1103 (real discount, real plan bullets, visible checkout errors) ·
ABA-1123 (purchases on the web build only) ·
ABA-1105 (payment funnel events, see [web-telemetry](web-telemetry.md)).
