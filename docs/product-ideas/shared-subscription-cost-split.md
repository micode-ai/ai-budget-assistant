---
id: shared-subscription-cost-split
title: 'Split a shared subscription and track who has paid their part'
status: dropped
priority: P2
created_at: 2026-12-01
jira_ticket:
---

# Split a shared subscription and track who has paid their part

## User story
As the person paying for a family or shared plan (Netflix, Spotify, a shared Notion or a car-sharing fee), I want to record who shares the cost and see who has paid me back each cycle, so that I stop chasing friends manually and my own spend shows only my share.

## Value hypothesis
The subscription manager records the full charge as the user's spend, which overstates it when three friends reimburse. Debts and receipt splitting already exist, but a recurring split has no home: users either forget the repayments or re-enter a split every month.

## Sketch
- On a subscription, add "Shared with" participants (names, optional account members) and each share.
- On each renewal booking, auto-create receivable rows per participant using the existing split-receivable accounting, so spend totals count only the user's share.
- Guest link / debt reminder reuse: send each participant the existing reminder link when a cycle is unpaid.
- Subscription card shows "2 of 3 paid this month" with a mark-as-paid action.
- Net cost per month is shown next to the gross price in the subscription list.

## Open questions
- Reuse receipt-split receivables or the debts model for the recurring rows?
- What happens when a participant leaves mid-cycle or the price changes?
- How should free-tier limits apply, if at all?

## Cost estimate
About 1.5 weeks, mostly wiring the renewal booking to the existing split accounting.
