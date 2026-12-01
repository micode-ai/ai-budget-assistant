---
id: pet-costs-tracking
title: 'Track what each pet costs, the way children and vehicles are tracked'
status: building
priority: P3
created_at: 2026-11-18
jira_ticket:
orchestration_run: 04279479-edf1-48cb-acfa-5bdea79d04c7
---

# Track what each pet costs, the way children and vehicles are tracked

## User story
As a pet owner, I want to see how much my dog or cat costs per month and per year, so that vet bills and food stop being invisible inside generic categories.

## Value hypothesis
Children and vehicles already prove that a per-entity cost view is valued. Pets are the same pattern, with large lumpy costs (vet) and a recurring one (food), and are an emotionally engaging, shareable feature.

## Sketch
- A "Pets" entity per account (name, species, birthday) reusing the child-cost attribution mechanism for categories and bulk assignment.
- Pet screen: cost by month, food vs vet vs other, total this year.
- Optional reminders for vaccination or flea treatment dates.
- Bulk-assign existing expenses from the transactions list.

## Open questions
- Generalise child and vehicle into one "tracked entity" instead of a third parallel implementation?
- Is demand large enough outside the Polish market?
- E2EE accounts: the same lock explanation as for children and vehicles.

## Cost estimate
About 1 week, much less if built on a generalised tracked-entity layer.
