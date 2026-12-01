---
id: streak-freeze
title: 'Streak freeze — protect a tracking streak from one missed day'
status: dropped
priority: P2
created_at: 2026-09-22
jira_ticket:
---

# Streak freeze — protect a tracking streak from one missed day

## User story
As a user who has logged expenses every day for weeks, I want a way to protect that streak when I miss a single day because I was traveling, sick, or just forgot, so that one bad day doesn't wipe out weeks of built-up motivation and make me give up on tracking altogether.

## Value hypothesis
The app already has a real `UserStreak` model (type `daily_tracking`) with `lastActivityDate`/`currentStreak` computed by `StreakService.updateStreak`, plus a whole cron (`tracking-gap-reminder.cron.ts`, ABA-292) built specifically because streaks breaking is a known abandonment trigger — it fires a nudge at day 3, 6, 9 of inactivity. But the streak mechanic itself is all-or-nothing: `streak.service.spec.ts`'s own documented test coverage includes "a timezone case showing one wall-clock instant yields opposite verdicts (continue vs. break)" — i.e. the system already knows streak-breaking can be an artifact of bad luck (timezone edges, one travel day, one hospital day) rather than genuine disengagement, yet offers no recovery. This is the single most proven retention mechanic in consumer apps with a daily-habit loop (Duolingo's streak freeze is credited as one of its highest-leverage retention features) and this app already has 100% of the underlying data model needed — it just needs a forgiveness token.

## Sketch
- Add a small `streakFreezesAvailable Int @default(1)` (or similar) column to wherever streak state lives, refilled periodically (e.g. one freeze per calendar month, capped at 2–3 banked) — deliberately simple, not a purchasable currency for v1.
- `StreakService.updateStreak` gains a branch: when a gap of exactly 1 day is detected and a freeze is available, auto-consume one freeze, keep `currentStreak` intact, and record that a freeze was used (so it can be shown, not silently hidden).
- Surface it: a small "🔥 Freeze available" indicator wherever the streak number is currently shown (home widget / gamification card), and a one-line note the day after a freeze auto-applies ("Your streak survived — a freeze covered yesterday").
- Deliberately auto-applied rather than requiring a manual "use my freeze" tap before the gap happens — the user doesn't know in advance they'll miss a day, so a Duolingo-style "buy back" after the fact (auto-apply if available, otherwise offer nothing) fits this app's low-friction ethos better than a proactive toggle.
- No push notification needed beyond what `tracking-gap-reminder.cron.ts` already sends — the freeze either silently absorbs day 1 of the gap (streak intact, no reminder needed) or, once freezes run out, the existing day-3/6/9 nudge cadence takes over unchanged.

## Open questions
- Refill cadence: monthly is simplest, but should it scale with subscription tier (e.g. Pro gets 2 freezes/month, free gets 1) as a light monetization hook, similar to how other gamification perks are tier-gated elsewhere in the app?
- Should a freeze auto-apply silently, or should the app ask ("Use a freeze to save your streak?") the next time the app is opened after a gap — the latter is more engaging but adds a confirmation step to a feature meant to reduce friction.
- Does this interact at all with the `budget_3months_no_exceed` achievement's own "Simplified" known-limitation logic, or is streak-freeze scoped purely to the `daily_tracking` streak type and safely isolated from achievements?

## Cost estimate
2–3 days: one migration + `StreakService` branch + a small UI indicator on the existing gamification card + one new i18n string set (× 9 locales) — the hard part (streak computation itself) already exists and is already unit-tested.
