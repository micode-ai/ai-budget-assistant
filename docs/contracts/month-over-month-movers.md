# Contract: month-over-month movers

**Module**: `apps/mobile/src/features/analytics/monthMovers.ts` (pure, store-free)
**Consumers**: `useMonthMovers` -> `MonthMoversCard` (Analytics tab, phone and desktop)

## `buildMonthMovers(current, previous, parentOf, limit = 3): MonthMovers`

- `current`, `previous`: `Map<categoryId | null, number>` of converted spend (already currency-filtered,
  split-attributed, planned/deleted excluded) for the selected month and the comparable previous window.
- Both are rolled up to top-level categories with `rollUpCategoryTotals` (same rule as the donut).
- `delta = current - previous` per category; zero deltas are dropped.
- Output:
  ```ts
  interface Mover { categoryId: string | null; current: number; previous: number; delta: number;
                    share: number /* |delta| / sum(|delta| of same sign), 0..1 */ }
  interface MonthMovers { increases: Mover[]; decreases: Mover[]; totalDelta: number }
  ```
- `increases`: top `limit` by delta desc; `decreases`: top `limit` by delta asc (most negative first).
- `share` = the mover's share of the total change in its direction (increases sum / decreases sum).
- `totalDelta = sum(current) - sum(previous)`.

## `useMonthMovers(timeRange, currency?, month?, year?)`

Returns `null` for non-month views, or when the previous window has no spend (no baseline) or there
are no movers. `partial` is true while the month is in progress (previous cut to the same days).
