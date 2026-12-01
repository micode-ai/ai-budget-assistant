---
id: subscription-manager
title: 'Subscription manager — track and manage recurring charges'
status: building
priority: P1
created_at: 2026-05-31
jira_ticket:
orchestration_run: 1c16d8f2-9cc2-4bd1-a5dd-311d5ca60962
---

# Subscription manager — track and manage recurring charges

## User story
As a user who pays for multiple subscriptions (streaming, SaaS tools, gym), I want a dedicated view that lists all my recurring charges with their renewal dates and combined monthly cost, so that I can decide which ones to cancel and never be surprised by a renewal.

## Value hypothesis
Fat Finder already detects subscriptions as `type: 'subscription'` findings. But those findings are ephemeral — regenerated on demand, not persistent, and not actionable. Users have no persistent list of "my subscriptions" and no way to mark one "I'm cancelling this." A subscription manager turns a passive AI insight into an ongoing tracker — directly addressing subscription fatigue, which is one of the top reasons people overspend on services.

## Sketch
- New `subscriptions` table: `id`, `accountId`, `name`, `amount`, `currencyCode`, `billingCycle` (monthly/yearly/quarterly), `nextRenewalDate`, `categoryId?`, `isActive`, `detectedFrom?: string` (expense ID that triggered detection), `createdAt`.
- `GET /subscriptions` + `POST /subscriptions` + `PATCH /subscriptions/:id` (toggle active, edit amount/date) + `DELETE /subscriptions/:id`.
- Fat Finder commit step (or new background job) can suggest adding detected subscriptions to the tracker — user taps "Track this" on a Fat Finder finding.
- Mobile: Settings → Subscriptions (or standalone screen linked from Fat Finder card and home screen widget); shows total monthly cost banner at top, list of active subscriptions with renewal countdown ("renews in 3 days"), inactive ones collapsed.
- Push notification 3 days before renewal (respects `notifyRecurringExpenses` pref or new `notifySubscriptionRenewals` pref).
- No AI cost: detection reuses Fat Finder findings; the manager itself is CRUD.

## Open questions
- Should subscriptions be editable independently of Fat Finder detection (manual entry only)?
- How do we handle yearly subscriptions in the "monthly cost" banner — divide by 12?
- Should a subscription automatically link to the expense rows it was detected from, enabling "this subscription was charged 3 times this year" history?
- Subscription pref: separate toggle or reuse `notifyRecurringExpenses`?

## Cost estimate
Roughly 6–9 days: schema + migration (1d), API CRUD (2d), Fat Finder integration hook (1d), mobile screen + widget (3d), notification (1d), testing (1d).
