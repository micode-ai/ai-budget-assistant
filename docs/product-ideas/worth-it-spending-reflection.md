---
id: worth-it-spending-reflection
title: 'Rate purchases as worth it or not and see regret-heavy categories'
status: building
priority: P3
created_at: 2026-12-01
jira_ticket:
orchestration_run: 5a4eb0f6-e49b-4fed-878c-90ff7b6e9142
---

# Rate purchases as worth it or not and see regret-heavy categories

## User story
As a user trying to spend more deliberately, I want to quickly mark a past purchase as worth it or not, so that I can see which categories and merchants I regret and cut those first.

## Value hypothesis
Budget apps show how much was spent, never whether it was worth it. A single reflective tap gives the user a personal signal that is far more motivating than a generic "reduce dining" target, and it differentiates the app from pure trackers without any AI cost.

## Sketch
- A weekly check-in card (or a notification action) shows three unrated purchases above a threshold with thumbs up/down.
- Rating stored on the expense as a nullable value; editable from the detail screen.
- Analytics card "Worth it": share of rated spend marked not worth it, by category and by merchant.
- Hook into existing reduction targets: suggest a target for the category with the highest regret share.
- Optional chat tool: "what did I regret last month?".

## Open questions
- Will users rate consistently, or does engagement drop after a week?
- Does a rating field on an E2EE row need encrypting alongside description?
- Where does this live so it does not clutter the dense dashboard?

## Cost estimate
About 1 week for the rating, check-in card and analytics card; chat tool extra 1-2 days.
