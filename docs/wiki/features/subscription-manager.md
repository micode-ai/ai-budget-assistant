# Subscription manager — tracking the user's recurring charges

*Hub: [api](../api.md)*

## What this is

A tracker for the user's own subscriptions — Netflix, a gym, SaaS. **Not** our Stripe billing:
that is [subscriptions](../subscriptions.md). This module stores what the user pays other people,
reminds them before a renewal, and books each renewal as an expense.

A merchant charged monthly that is not tracked yet is offered here, prefilled, by the H9 context hint on the expense detail and the Plan tab — see [context-hints](context-hints.md).

## Entry points

- `apps/api/src/modules/user-subscriptions/` — service, controller,
  `subscription-renewal.cron.ts` (`addCycle`)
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

**Two daily crons.** 08:00 UTC `handleDueRenewals` books due renewals; 09:00 UTC sends a
`subscription_renewal` reminder to every account member three days ahead, gated by
`user.notifySubscriptionRenewals`.

**The calendar view** projects `nextRenewalDate` forward and back by the billing cycle to find every
renewal day in the displayed month — a weekly subscription can appear five times.

**Overlap card (ABA-936).** `features/subscriptions/overlapGroups.ts` groups active subscriptions by a
coarse category guessed from the name dictionary and shows `OverlapCard` above the list when two or
more share one. Device-side, no API or migration.

## Invariants

**Overlap dismissal is per group and per device** (`overlapDismissalStore`, MMKV); the key carries the
member ids, so a newly added overlapping service re-surfaces it. The combined cost is shown only when
all members share one currency — never an unconverted sum.

**Booking a renewal and advancing `nextRenewalDate` happen in one `$transaction`**, so a crash
cannot charge twice.

**At most one charge per subscription per run.** A long-overdue subscription catches up one period
a day rather than bursting.

**The booked expense is attributed to the account owner** (`accountMember role: 'owner'`), dated on
the renewal date, `source: 'manual'`.

## Known gaps

- Overlap: no user-editable category and no monthly-digest line yet; the dictionary is hand-kept and bundles can false-positive (hence dismissal).

- The booked expense is still `source: 'manual'`, but since ABA-776 it carries `userSubscriptionId`
  (set only by the renewal cron, no FK), which the fixed-vs-flexible card and the forecast read
  directly ([analytics-cash-flow](analytics-cash-flow.md)). Renewals booked before ABA-776 were
  linked once by a data migration ([ABA-788](https://github.com/micode-ai/ai-budget-assistant/issues/826)) where exactly one subscription of the account matched name,
  amount and currency and predated the row; one whose subscription was renamed or repriced since
  stays unlinked and is still recognised by name or category + amount.

## History

ABA-208 (the tracker) · ABA-209 (entry points — the screen shipped with none) · ABA-211 (auto-charge)
· ABA-259 (renewal calendar) · ABA-936 (overlap card).
