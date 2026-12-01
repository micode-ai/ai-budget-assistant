---
id: anomaly-alert-mark-as-normal
title: 'Anomaly alerts: a "This is normal for me" action that stops repeat alerts'
status: building
priority: P2
created_at: 2026-11-08
jira_ticket:
orchestration_run: 55b32fa5-28fe-47a3-b91f-e2b8a1209a17
---

# Anomaly alerts: a "This is normal for me" action that stops repeat alerts

## User story
As a user who gets proactive anomaly alerts, I want to tell the app "this is normal" for a merchant or category, so that I stop getting the same false alarm and keep trusting the alerts that matter.

## Value hypothesis
Alerts are rule-based with no feedback loop. A user whose rent, annual insurance or a regular big shop trips a rule gets the same alert again and eventually ignores or disables all of them. One tap that teaches the rule lowers noise and keeps the feature useful.

## Sketch
- Add a "Normal for me" button on the alert card and in the push action.
- Store a per-account suppression keyed on the anomaly type plus the lowercased merchant or category id.
- The detectors check the suppression before calling `AnomalyAlertWriterService.createAlert`.
- Settings list the suppressions with a remove control.
- Suppress only that type, so a duplicate-charge alert for the same merchant still fires.

## Open questions
- Should the suppression expire, for example after 6 months, or last until removed?
- Do shared accounts share suppressions, or is it per member?
- Does raising the threshold (3x instead of 2x) work better than a full mute?

## Cost estimate
About 3-4 days: one small table, a check in the writer, a button and a settings list, plus 9-locale strings.
