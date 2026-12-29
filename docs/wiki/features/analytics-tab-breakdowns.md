# Analytics tab: merchant and income-category breakdowns

*Hub: [analytics-insights](../analytics-insights.md) · related: [merchants](merchants.md)*

## What this is

Two donut-plus-rows breakdowns on the Analytics tab, both computed on the device from data already
in the stores: where the money went by merchant, and where income came from by category.

## Entry points

- `apps/mobile/src/features/analytics/useMerchantAnalytics.ts` → `merchantSpending: MerchantSpending[]`, grouping
  in the pure `merchantGrouping.ts` (`groupMerchants`, tested in `__tests__/merchantGrouping.test.ts`)
- `apps/mobile/src/features/analytics/useIncomeAnalytics.ts` → `incomeByCategory: IncomeCategorySpending[]`,
  `INCOME_CATEGORY_COLORS`
- Both composed by `useAnalytics` / `useAnalyticsScreenData`, filtered by `useFilteredTransactions`
- `apps/mobile/src/components/analytics/MerchantBreakdown.tsx`,
  `apps/mobile/src/components/analytics/IncomeCategoryBreakdown.tsx` — the shared
  `InteractiveDonutChart` + row-list pattern also used by `TagBreakdown`
- Phone layout: `apps/mobile/src/components/analytics/AnalyticsMobile.tsx`; desktop:
  `apps/mobile/src/components/analytics/desktop/BreakdownGrid.tsx`

## Key concepts

**Merchants.** Expenses with a null or blank merchant are excluded. The rest are grouped by
`trim().toLowerCase()` (the key `MerchantCategoryRule` uses), so `Lidl` and `LIDL` are one slice,
labelled with the group's most common spelling (first seen wins a tie). The merge is display-only:
no row is rewritten. Groups are sorted by amount and cut to the top eight plus an "Other" remainder
(`analytics.merchantOther`). Each named merchant carries `visits` and `averageTicket`, shown as a
"N visits · avg X" line (`analytics.merchantStats_*`, a plural key). The phone shows it in
`MerchantBreakdown`; desktop shows it through `BreakdownRow.caption`. Percentages are of
merchant-tagged spending only, not of all spending.

**Income categories.** Incomes in the same date and currency filter as the expense views, grouped by
`categoryId`; uncategorized income is labelled `analytics.incomeCategoryOther`. Its palette is the
green/teal `INCOME_CATEGORY_COLORS`, distinct from the expense `CATEGORY_COLORS`, and it has no
vs-average chip.

**Placement on the phone.** The income breakdown sits after the AI insights section and before the
spending trend; the merchant breakdown sits between the category and tag breakdowns. Each renders
only when it has at least one row.

## Known gaps

- Grouping ignores only case and edge spaces: `Lidl` and `Lidl Sp. z o.o.` are still two slices;
  the merge tools on [merchants](merchants.md) are the remedy.
- Income-category colours are assigned before the sort, so a slice's colour follows first
  appearance, not rank.

## History

ABA-174 (merchant breakdown) · ABA-178 (income category breakdown) · ABA-765 (case-insensitive
merchants, visits and average ticket).

**When I spend** ([ABA-798](https://github.com/micode-ai/ai-budget-assistant/issues/836)). `spendingCalendar.ts` builds a year of Monday-started weeks shaded by
quartile of spending days (not by the maximum, so one big purchase does not wash the rest out) and the
average per day of the financial month over the 12 complete months before the current one — months
with no spending at all are dropped, and a short month does not count toward days it lacks. Dates only:
production has no purchase time on any expense (the `time` column is empty, bank imports carry a date),
so an hour-of-day view would be invented — do not add one without a data source. `SpendingCalendarCard`
shows only the most recent weeks that fit at 9 px or more, so a phone gets about six months and the
subtitle says so.

**Weekday pattern** ([ABA-913](https://github.com/micode-ai/ai-budget-assistant/issues/953)). `DayOfWeekSection` (phone and desktop) plots the average per occurrence of each weekday,
from the pure `weekdayPattern.ts`: occurrences are the weekday's calendar days in the period up to today, so a five-Saturday month is not biased and a future day never counts. The insight is the
peak day's share of total spending (`analytics.peakDayShareInsight`). Rows come from `useFilteredTransactions` (planned, split-receivable and debt rows already excluded) and dates through `transactionDay`.
Not done: tapping a bar to open a weekday-filtered transaction list, and category chips. Contract: weekday-spending-pattern (docs/contracts, local only).

**Bills by service** ([ABA-1089](https://github.com/micode-ai/ai-budget-assistant/issues/1132)). `ServiceCostsCard` (phone and desktop) shows 12 months whatever the period picker says, in the display currency; hidden while loading, on a failed load and when there are no bills. See [utility-bill-readings](utility-bill-readings.md).

**Habits** ([ABA-918](https://github.com/micode-ai/ai-budget-assistant/issues/958)). `HabitCostCard` (phone and desktop) lists merchants bought often in small amounts, from the pure
`habitCost.ts` (`buildHabits`) via `useHabitCosts`. Window: the trailing 90 days, independent of the period picker. A habit has at least 12 purchases on at least 6 distinct weeks and a median ticket no
more than twice the overall median; it shows visits, average ticket, a monthly figure and a yearly one. Invariant: the yearly figure is a projection, so copy always says "at this pace" and stays neutral.
Not done: tap-to-filter (the transactions screen has no merchant filter param), a "Set a cap" shortcut, category habits.

**Month calendar** ([ABA-961](https://github.com/micode-ai/ai-budget-assistant/issues/1001)). `MonthCalendarCard` (phone and desktop, month range only) shows the selected period as a Monday-first 7-column grid from the pure `monthHeatmap.ts`, fed by `dailySpending` (so planned, split-receivable and debt rows are already out and amounts are in the display currency). Shade is relative to the MEDIAN spending day (<=0.5x, <=1x, <=2x, above), so one huge purchase does not wash the rest out; future days are drawn empty, never counted as no-spend. Tapping a day opens the existing drill-down straight at the DAY level for that local day (`openDayDrillDown` / `dayDrillDown.ts`, ABA-968) — the day's transactions in one tap; before that it opened the month level narrowed to the day and needed two more taps. For a month-level request with no `parentId` the API derives the month crumb's id from the range (ABA-966) and `localizeDrillDown.ts` falls back to the crumb label, or the title loses its month ("Wydatki: "); week bars are relabelled from `drillDown.weekLabel`; desktop hover shows the day total. It complements, not replaces, the year-scale "When I spend" grid above. Not done: income-day markers, week/custom ranges, sharing a component with the no-spend-day challenge.
- [ABA-966](https://github.com/micode-ai/ai-budget-assistant/issues/1007): a drill-down opened from the month calendar titled "Wydatki: " with no month and showed untranslated "Week N" bars; fixed on both sides, localization extracted to the pure `features/analytics/localizeDrillDown.ts`.
- [ABA-968](https://github.com/micode-ai/ai-budget-assistant/issues/1009): a month-calendar day tap opens the drill-down at the day level (the day's transactions) instead of the month level narrowed to the day.
