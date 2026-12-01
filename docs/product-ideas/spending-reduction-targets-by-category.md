---
id: spending-reduction-targets-by-category
title: 'Set a reduction target for one category and track progress against last month'
status: building
priority: P3
created_at: 2026-11-26
jira_ticket:
orchestration_run: f4f9e751-f565-45bd-ad0c-836aaec8179e
---

# Set a reduction target for one category and track progress against last month

## User story
As a user who wants to cut one habit (eating out, delivery, impulse shopping), I want to say "20% less than last month" and see progress, so that I do not have to invent a budget number from scratch.

## Value hypothesis
Budgets ask for an absolute limit, which people guess badly; the real intent is relative ("less than I do now"). The app already computes per-category history and averages, so the baseline is free. A relative target is easier to commit to and gives a clear win to share or celebrate through the existing streak and achievement system.

## Sketch
- From a category's analytics page: "Reduce by 10 / 20 / 30%". The baseline is last month's total or the trailing three-month average, chosen once and shown.
- A progress bar on the category and a home widget: "Eating out: 340 of 480 zł, 12 days left, on track".
- Crossing the target sends the existing budget-threshold push wording, not a new system.
- At period end a short result card ("You spent 24% less") and an achievement for the first met target.

## Open questions
- Is this just a budget with a pre-filled amount? If so, ship it as a budget creation shortcut ("create from last month minus 20%") and skip new entities.
- Seasonal categories make a baseline misleading; allow the three-month average to be swapped for last year's same month.
- Split-aware attribution must be used for the baseline, as in the budget progress code.

## Cost estimate
Under 1 week if built as a budget-creation shortcut over existing budgets and history; 1.5 weeks with its own widget and result card.
