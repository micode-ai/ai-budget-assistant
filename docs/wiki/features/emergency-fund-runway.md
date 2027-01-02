# Emergency fund runway

*Hub: [analytics-insights](../analytics-insights.md) · related: [goals](goals.md), [safe-to-spend](safe-to-spend.md)*

## What this is

How many months of typical spending the account's money would cover, shown as a home widget and a card above the Goals list. Tapping expands the breakdown; two buttons create an emergency-fund goal for 3 or 6 months of spend. Deterministic, free on every tier, device-side only (ABA-880).

## Entry points

- `packages/shared-utils/src/formatting/emergency-runway.ts` — `computeEmergencyRunway`
- `apps/mobile/src/features/insights/useEmergencyRunway.ts`
- `apps/mobile/src/components/widgets/EmergencyRunwayCard.tsx`
- `apps/mobile/src/components/home/HomeWidgetSwitch.tsx` (`emergencyRunway` case), `apps/mobile/app/goals/index.tsx`
- Test: `apps/mobile/src/features/insights/__tests__/emergencyRunway.test.ts`

## Key concepts

Runway = wallet balance (all currencies converted to the base) ÷ average spend of the last up-to-3 full calendar months. The partial current month is ignored; a young account is averaged over the months it has. Spend excludes deleted, planned, debt and split-receivable rows.

## Invariants

- All copy frames the figure as an estimate, never advice.
- The months figure is formatted with `getIntlLocale()` before it goes into the string: a raw number prints a dot in every language.
- Never average in months before the first spend, or a new account looks like it spends a third of reality.
- No API twin: nothing server-side reads it. If a server consumer appears, add a mirrored pair and a parity test.
- A new `WidgetKey` needs `WIDGET_KEYS`, a `HomeWidgetSwitch` case and the `WidgetsSettings` label.

## Open

Per-account savings flag (liquid vs. not), essential-category flag, feeding the Financial Health Score.
