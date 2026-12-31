# Subscription manager — tracking the user's recurring charges

*Hub: [api](../api.md)*

## What this is

A tracker for the user's own subscriptions — Netflix, a gym, SaaS. **Not** our Stripe billing:
that is [subscriptions](../subscriptions.md). This module stores what the user pays other people,
reminds them before a renewal, and books each renewal as an expense.

A merchant charged monthly that is not tracked yet is offered here, prefilled, by the H9 context hint on the expense detail and the Plan tab — see [context-hints](context-hints.md).

## Entry points

- `apps/api/src/modules/user-subscriptions/` — service, controller,
  `subscription-renewal.cron.ts` (steps with `addCycle` from `cash-flow-dates.ts`)
- Endpoints: `GET /user-subscriptions` (active first), `POST`, `PATCH :id`, `DELETE :id` (writes
  behind `ViewerBlockGuard`)
- Mobile: `src/stores/userSubscriptionStore.ts`, `app/subscriptions/{index,new,[id]}.tsx`,
  `src/components/subscriptions/SubscriptionCalendarView.tsx`, `src/hooks/useSubscriptionCalendar.ts`
- Entry points in the app: the Plan tab's Subscriptions section ([plan-tab](plan-tab.md); the
  Settings row was removed in ABA-923), the feature catalog, the
  `subscriptions` quick action, the desktop dashboard's attention panel and rail quick links, and
  Fat Finder's "Track this" on a subscription finding (pre-fills `new.tsx`)

## Key concepts

**`monthlyEquivalent` and `daysUntilRenewal` are computed at query time**, never stored
(yearly ÷ 12, quarterly ÷ 3, weekly × 52/12).

**Two daily crons.** 08:04 UTC `handleDueRenewals` books due renewals; 09:09 UTC sends a
`subscription_renewal` reminder to every account member three days ahead, gated by
`user.notifySubscriptionRenewals`.

**The calendar view** projects `nextRenewalDate` forward and back by the billing cycle to find every
renewal day in the displayed month — a weekly subscription can appear five times.

**Overlap card (ABA-943).** `features/subscriptions/overlapGroups.ts` groups active subscriptions by a
coarse category guessed from the name dictionary and shows `OverlapCard` above the list when two or
more share one. Device-side, no API or migration.

**Annual-plan hint (ABA-995).** On a monthly subscription's detail screen, `AnnualPlanCard` takes an
annual price (in the subscription's currency) and shows the yearly cost of the monthly plan, the saving
and the break-even month; "Switch to annual" is a normal `PATCH` to `yearly` + the annual amount,
leaving `nextRenewalDate` alone. The list shows a summary line from `totalAnnualSaving`. Maths:
`features/subscriptions/annualComparison.ts`; prices: `annualHintStore` (MMKV, per device).

**Cancelled savings tally (ABA-996).** `isActive=false` is the "cancelled" state; the API stamps
`cancelledAt` (date) on the active→inactive `PATCH` and clears it on re-activation. The list shows the
inactive rows under a "Cancelled" title and a card "you save X/month by cancelling N" plus an
*estimated* cumulative (full months since `cancelledAt` × monthly equivalent). Maths:
`features/subscriptions/cancelledSavings.ts`. Contract: `docs/contracts/cancelled-subscription-savings-tally.md`.

## Invariants

**A row with `policyType` is an insurance policy** ([insurance-policies](insurance-policies.md)): it is charged like any subscription but is left out of the overlap card and the cancelled-savings tally.

**The savings tally sums one currency only** (the display currency, else the largest group) and never
feeds spend, analytics, forecast or safe-to-spend. Rows cancelled before ABA-996 have no date: they
count monthly, not cumulative. Not yet built: the gamification badge, and auto-reopening on a new
charge from the same merchant.

**The annual price is device-only** (no API, no migration), keyed `accountId:subscriptionId`. The
summary sums savings only within one currency and only above 10% of the yearly cost — never an
unconverted sum.

**Overlap dismissal is per group and per device** (`overlapDismissalStore`, MMKV); the key carries the
member ids, so a newly added overlapping service re-surfaces it. The combined cost is shown only when
all members share one currency — never an unconverted sum.

**`renewalDay` keeps the day of the charge ([ABA-1129](https://github.com/micode-ai/ai-budget-assistant/issues/1172)).** `nextRenewalDate` is overwritten on every renewal,
so once February moves it from the 31st to the 28th the date alone has lost the 31st. Everything that
advances the date (renewal cron, re-activation, leaving the archive) writes the day with it, and every
reader passes `renewalDay ?? the date's own day`. Null until the first renewal. The edit form always
sends the date back, so only a *different* date resets the day. Rows that had already settled on the
28th before this change stay there until the user edits the date.

**Booking a renewal and advancing `nextRenewalDate` happen in one `$transaction`**, so a crash
cannot charge twice.

**At most one charge per subscription per run.** A long-overdue subscription catches up one period
a day rather than bursting.

**Re-activating rolls a past `nextRenewalDate` forward** (ABA-1010): nothing was charged while it was
cancelled, and the catch-up above would book one missed period a day.

**The booked expense is attributed to the account owner** (`accountMember role: 'owner'`), dated on
the renewal date, `source: 'manual'`.

## Known gaps

- Annual hint: no stored typical prices for known services, no trial-aware suggestion, no cash-flow forecast note, no audit log of the switch; the hint does not follow the user to another device.

- Overlap: no user-editable category and no monthly-digest line yet; the dictionary is hand-kept and bundles can false-positive (hence dismissal).

- The booked expense is still `source: 'manual'`, but since ABA-776 it carries `userSubscriptionId`
  (set only by the renewal cron, no FK), which the fixed-vs-flexible card and the forecast read
  directly ([analytics-cash-flow](analytics-cash-flow.md)). Renewals booked before ABA-776 were
  linked once by a data migration ([ABA-788](https://github.com/micode-ai/ai-budget-assistant/issues/826)) where exactly one subscription of the account matched name,
  amount and currency and predated the row; one whose subscription was renamed or repriced since
  stays unlinked and is still recognised by name or category + amount.

## History

ABA-208 (the tracker) · ABA-209 (entry points — the screen shipped with none) · ABA-211 (auto-charge)
· ABA-259 (renewal calendar) · ABA-943 (overlap card) · [ABA-995](https://github.com/micode-ai/ai-budget-assistant/issues/1038) (annual-plan hint) · [ABA-1129](https://github.com/micode-ai/ai-budget-assistant/issues/1172) (the day of the charge survives short months).
