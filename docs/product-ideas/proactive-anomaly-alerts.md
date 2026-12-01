---
id: proactive-anomaly-alerts
title: 'Proactive anomaly alerts — the app notices weird spending before you do'
status: shipped
priority: P1
created_at: 2026-06-10
jira_ticket:
---

# Proactive anomaly alerts — the app notices weird spending before you do

## User story
As a busy user, I want a push notification when something unusual happens in my money (a subscription got more expensive, a category doubled, a duplicate charge), so that the app works for me even when I never open it.

## Value hypothesis
Today every insight (Fat Finder, AI insights, vs-average chips) requires the user to *open the app and look*. Proactive value delivery is what makes finance apps sticky — a single "Netflix charged you 43 zł, up from 29 zł" push creates more trust than ten dashboards. All detection inputs already exist server-side; this is packaging existing intelligence into a daily cron + push.

## Sketch
- Daily cron (pattern of `debt-reminder.cron.ts`) runs cheap rule-based detectors per account — **no LLM cost**:
  - subscription/recurring price increase (same `externalRef`/merchant, amount up >10%);
  - possible duplicate charge (same merchant + amount within 48h);
  - category spend >2× its 3-month average mid-month;
  - new recurring-looking merchant (3rd charge, same amount cadence) → "track as subscription?" deep-link to prefilled `/subscriptions/new`.
- Max 1 push per day per account (pick highest-severity finding) to avoid fatigue.
- New `NotificationType: 'anomaly_alert'` + `notifyAnomalyAlerts` preference (default on) in the existing notifications settings screen.
- Tapping the push deep-links to the relevant expense / subscription (pattern of `chat_mention` deep-link).

## Open questions
- Thresholds need tuning — what false-positive rate makes users disable it?
- Should detections also appear as an in-app "Alerts" feed so they're not lost after the push?
- Per-currency normalization for the ×2 category rule (convert via exchange rates first?).

## Cost estimate
~1 week: one cron with 4 rule detectors + notification type + preference toggle + deep-links; no schema beyond a dedup table for already-sent alerts.
