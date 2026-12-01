---
id: gift-and-occasion-budgets
title: 'Plan gift and holiday spending per person and occasion'
status: idea
priority: P2
created_at: 2026-12-01
jira_ticket:
---

# Plan gift and holiday spending per person and occasion

## User story
As a user who buys gifts for family and friends, I want to set a budget per occasion (Christmas, a birthday, Mother's Day) and per recipient, so that I do not overspend in the one or two months a year when spending spikes.

## Value hypothesis
Seasonal gift spending is the classic budget blow-out and does not fit a monthly category budget: it is lumpy, person-specific and date-driven. Users feel in control when they see "Mum: 80 of 100 PLN used, 12 days left" instead of a mixed-up "Gifts" category. Sinking funds cover annual bills but not per-person planning.

## Sketch
- New "Occasions" list: name, date, total budget, optional recipients each with a planned amount.
- Tag an expense (or a receipt line) to an occasion and recipient from the expense form, reusing the existing tag/project association pattern.
- Occasion card on the dashboard in the 30 days before the date: spent vs planned, per-recipient bars.
- Push 14 and 3 days before the date if planned items are still unbought.
- Yearly recurrence: the occasion list re-creates itself next year with last year's actual spend shown as a hint.

## Open questions
- Is this a new entity or a specialisation of projects (which already have budgets)?
- Gifts hidden from a shared account partner (surprise problem): is a private occasion needed?
- Does last year's data exist for enough users to make the hint useful?

## Cost estimate
About 1-1.5 weeks if built on projects; 2 weeks as a new entity with sync.
