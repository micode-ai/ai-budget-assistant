# Contract: annual vs monthly subscription hint

## `apps/mobile/src/features/subscriptions/annualComparison.ts` (pure, no I/O)
```ts
interface AnnualComparison {
  yearlyCostMonthly: number;   // monthly amount × 12
  annualPrice: number;
  saving: number;              // yearlyCostMonthly − annualPrice, may be <= 0
  savingPercent: number;       // saving / yearlyCostMonthly × 100, 1 decimal-free rounded
  breakEvenMonths: number | null; // ceil(annualPrice / monthly); null when annual is not cheaper
  worthSwitching: boolean;     // saving > 0
}
compareAnnual(monthlyAmount: number, annualPrice: number): AnnualComparison | null
// null for non-finite / <= 0 input
totalAnnualSaving(subs, hints, minPercent = 10): { total: number; currencyCode: string } | null
```
Invariants: only active `monthly` subscriptions count; money is summed only within one currency
(mixed currencies → null, never an unconverted sum); a saving under `minPercent` of the yearly cost
is not surfaced in the summary.

## `annualHintStore.ts`
Zustand + MMKV `subscription-annual-hint`; `prices: Record<`${accountId}:${subId}`, number>`;
`setPrice(accountId, subId, price|null)`, `getPrice`, `reset()`.

## UI
`AnnualPlanCard` props: `sub`, `canEdit`, `onSwitched`. Copy `subscriptionManager.annual.*` in 11 locales.
"Switch to annual" → `updateSubscription(id, { billingCycle: 'yearly', amount: annualPrice })`.
