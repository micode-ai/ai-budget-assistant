---
id: project-budget-pace-alert
title: 'Warn me when a project is on pace to exceed its budget'
status: dropped
priority: P3
created_at: 2026-11-30
jira_ticket:
---

# Warn me when a project is on pace to exceed its budget

## User story
As a user running a renovation, wedding or holiday as a project, I want a push when spending on it is on pace to pass its budget before its end date, so that I can react while there is still something to adjust.

## Value hypothesis
`Project` already has `budget`, `startDate` and `endDate`, but the only feedback is what the user sees when they open the project. Category budgets have threshold pushes and a projection, so projects are the one budgeted thing that stays silent. Large one-off projects are where overspend hurts most.

## Sketch
- A daily check for active projects with a budget: spent so far over the budget, and a linear pace to `endDate`.
- Push at 80% of budget and when the pace projects over 100%, deduped per project and threshold the way the budget threshold pushes are.
- The project screen shows a "projected total" line beside the budget, labelled as an estimate.
- Reuses the budget projection util, with the single-largest-day rule so one big purchase does not read as a trend.

## Open questions
- Is the budget in the project's own `currencyCode`? Converting to it needs the existing FX helper.
- Do planned expenses count? They must not, as everywhere else.
- Should an open-ended project with no `endDate` only get the 80% push?

## Cost estimate
About 3 days: cron and dedup, a projection line on the screen, copy in 11 locales.
