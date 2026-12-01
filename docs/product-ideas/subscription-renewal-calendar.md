---
id: subscription-renewal-calendar
title: 'Subscription renewal calendar — see upcoming charges at a glance'
status: building
priority: P2
created_at: 2026-06-15
jira_ticket:
orchestration_run: 6b08865d-addf-44b6-ae28-c19f5478a375
---

# Subscription renewal calendar — see upcoming charges at a glance

## User story
As a user who tracks multiple subscriptions, I want to see a simple calendar view of when each subscription renews this month, so that I can plan my cash flow and avoid surprise charges.

## Value hypothesis
The subscriptions list (`app/subscriptions/index.tsx`) shows a sorted list with a "monthly total" banner, but gives no temporal context — users have to mentally calculate "Netflix renews on the 14th, Spotify on the 22nd, gym on the 1st." A calendar overlay makes this effortless, letting users spot "expensive weeks" and time discretionary purchases accordingly. The existing `CalendarWidget` pattern (day grid + dots) can be reused with almost no new primitives.

## Sketch
- Add a "Calendar" toggle button to the subscriptions index screen header (same icon pattern as the filter bar on expenses).
- When toggled on, render a month grid (reuse the `useCalendarData` hook logic or a simpler inline version) where each day with a renewal due shows a colored dot + subscription name below the day number.
- Tapping a day opens a small bottom-sheet listing that day's renewals with amounts (same modal pattern as the calendar widget drill-down).
- Next month / prev month navigation via the existing `usePeriodNavigation` hook.
- Data is 100% client-side: compute each subscription's next/past renewal dates for the displayed month from `nextRenewalDate + billingCycle` arithmetic (same `addCycle` logic already in the API cron).
- No new API endpoint needed.

## Open questions
- Monthly view only, or should we also support weekly view for dense subscription sets?
- Should paused subscriptions be dimmed but still shown, so users remember what's "on hold"?
- Is reusing `useCalendarData` straightforward enough, or would we need a dedicated lighter-weight hook?

## Cost estimate
1–2 days: calendar grid component reuse + renewal-date projection logic + bottom-sheet drill-down.
