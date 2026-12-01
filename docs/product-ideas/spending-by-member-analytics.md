---
id: spending-by-member-analytics
title: 'Analytics: who spent what on a shared account'
status: building
priority: P2
created_at: 2026-11-08
jira_ticket:
orchestration_run: fb4045b1-6d17-49d7-a94a-b9fff64b6ef4
---

# Analytics: who spent what on a shared account

## User story
As a member of a shared household account, I want to see spending broken down by member (and by member within a category), so that we can discuss where the money goes without scrolling the list.

## Value hypothesis
Every expense already carries `createdByUserName`, but it is only a label on the row. Couples and families sharing an account ask "who spends the most on groceries or eating out?" Answering it turns existing data into a conversation tool and a reason to invite the partner.

## Sketch
- A "By member" segment next to the by-merchant and by-income-category donuts in the Analytics tab.
- Tapping a member filters the transactions list by creator.
- Computed on the device from existing rows, with no API change, like the merchant donut.
- Respect split-aware category attribution so splits are counted correctly.
- Hidden on personal accounts.

## Open questions
- Is a per-member view socially sensitive? An owner toggle may be needed.
- Where does this belong on the desktop analytics layout?
- Do E2EE tiers hide creator names?

## Cost estimate
About 3-5 days including the desktop layout, with no migration.
