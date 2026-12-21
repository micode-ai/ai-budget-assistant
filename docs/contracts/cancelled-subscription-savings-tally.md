# Contract: Savings tally for cancelled subscriptions

## Data model
Prisma `UserSubscription`: `cancelledAt DateTime? @map("cancelled_at") @db.Date` (migration `20261221100000_add_user_subscription_cancelled_at`, nullable, no backfill).

Shared-types `UserSubscription`: `cancelledAt: string | null` (`YYYY-MM-DD`).

## API (`user-subscriptions`)
- `PATCH :id` with `isActive: false` on an active row sets `cancelledAt = dto.cancelledAt ?? today (UTC date)`.
- `PATCH :id` with `isActive: true` sets `cancelledAt = null` (resubscribed: leaves the tally).
- `isActive` unchanged → `cancelledAt` untouched (an explicit `dto.cancelledAt` on an inactive row edits the date).
- `UpdateUserSubscriptionDto.cancelledAt?: string` (ISO date). Every response includes `cancelledAt`.
- Never read by spend, analytics, forecast or safe-to-spend.

## Mobile module `features/subscriptions/cancelledSavings.ts`
```ts
export interface CancelledSavings {
  currencyCode: string;
  monthly: number;      // Σ monthlyEquivalent of cancelled rows in that currency
  cumulative: number;   // estimated: full months since cancelledAt × monthlyEquivalent; undated rows add 0
  count: number;        // cancelled rows included
  excluded: number;     // cancelled rows in other currencies (not summed)
}
export function computeCancelledSavings(subs, preferredCurrency, now?): CancelledSavings | null
```
Rules: only `!isActive`; null when none or monthly ≤ 0; currency = preferred if present, else largest group; cumulative is "estimated" in copy.

## UI
Subscriptions screen: a savings card under the total card, and the inactive rows grouped under a "Cancelled" section title. i18n keys `subscriptionManager.cancelledTitle|savedSummary|savedCumulative` in all 11 locales.
