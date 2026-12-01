---
id: goal-starter-templates
title: 'Goal starter templates (Emergency fund, Vacation, New car...)'
status: approved
priority: P2
created_at: 2026-09-23
jira_ticket:
---

# Goal starter templates (Emergency fund, Vacation, New car...)

## User story
As a new user who wants to start saving but doesn't know what target or deadline to pick, I want to choose a ready-made goal template so that I get a sensible starting point in one tap instead of staring at a blank "target amount" field.

## Value hypothesis
`goals/new.tsx` today is a blank form: name, target amount, deadline, nothing else. A user who has never explicitly saved toward anything has no anchor for what a reasonable emergency-fund or vacation-fund number even looks like, which is exactly the kind of decision-paralysis moment that causes people to close the form without creating a goal. The app already computes the one number that would make a template genuinely useful rather than generic — average monthly spend is available from the expense store (the same data `SafeToSpendService` and Fat Finder already read) — so an "Emergency fund" template can suggest "3 months of your own spending" instead of a made-up round number. Goals also feed the Financial Health Score (goal progress is one of its four components) and the goal-contribution log (ABA-262), so more goals created means more of the app's existing machinery lighting up for that user, not a disconnected feature.

## Sketch
- Add a "Start from a template" row above the blank form on `goals/new.tsx`, opening a small picker: Emergency fund, Vacation, New car / big purchase, Home down payment, Debt-free buffer.
- Templates are a client-side, i18n-keyed array (`src/utils/goalTemplates.ts`) — name, icon, a suggested-target strategy (e.g. Emergency fund = `3 × avg monthly expense` from `useAnalytics`/expense store; Vacation/New car = no computed suggestion, just a friendly placeholder and a shorter default deadline horizon), and a default deadline horizon in months.
- Picking a template pre-fills name/target/deadline on the existing form — nothing is created until the user taps the existing Save button, so validation and the existing `addGoal` action are untouched.
- No new API endpoint and no schema change — this is purely a smarter pre-fill layer in front of the goal that already exists.

## Open questions
- Is "3 months of average spend" the right default for Emergency fund, or should it read from `SafeToSpendService`'s obligations figure instead (closer to "what you actually need to cover", not just historical average)?
- Should templates disappear (or gray out) once the user already has an active goal of that same template kind, to nudge toward a genuinely new goal rather than a duplicate?
- Worth a "custom" fallback tile that just opens today's blank form, so the template picker never feels like the only way in?

## Cost estimate
1-2 days: template definitions + picker UI + pre-fill wiring + i18n across 9 locales (label/description keys only, amounts are computed).
