# Contract: emergency-fund runway

**`@budget/shared-utils` `computeEmergencyRunway({ liquidBalance, spends, now })`** returns `{ runwayMonths | null, avgMonthlySpend, liquidBalance, monthsObserved, target3, target6, status }`, `status` one of `insufficient_data | low | building | solid | strong` (runway < 1, < 3, < 6, ≥ 6 months). Spends are positive amounts already in the base currency.

**Window** — the up-to-3 complete calendar months before `now`; the current month is excluded as partial. Months before the first recorded spend are not averaged in. Less than one full month of spend, or a zero average, gives `runwayMonths: null`, `insufficient_data`. A negative balance clamps to 0 months. Runway is rounded to one decimal.

**Mobile** — `useEmergencyRunway()` (balance = account wallet summed in the base currency; spend excludes deleted, planned, debt and split-receivable rows); `EmergencyRunwayCard` is the home widget (`WidgetKey` `emergencyRunway`) and the header of the Goals list; it creates a goal named by `emergencyRunway.goalName`, target `target3`/`target6`, deadline one year out, only when `canEdit`.

**Invariants** — deterministic and free, no API or model; all copy says estimate; no server consumer, so no API twin exists; adding a `WidgetKey` needs `WIDGET_KEYS`, the `HomeWidgetSwitch` case and the settings label.
