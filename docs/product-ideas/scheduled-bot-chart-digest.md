---
id: scheduled-bot-chart-digest
title: 'Schedule a favourite chart to arrive in Telegram, WhatsApp or Slack'
status: building
priority: P2
created_at: 2026-12-01
jira_ticket:
orchestration_run: 11269071-798d-4c24-8218-201929a1b7c2
---

# Schedule a favourite chart to arrive in Telegram, WhatsApp or Slack

## User story
As a user who lives in a messenger, I want my chosen spending chart delivered on a schedule, so that I see my money picture without opening the app or asking for it.

## Value hypothesis
Bots can now render charts on demand (ABA-863..865), and the weekly voice digest proves scheduled delivery works. Combining them turns the bots from a pull tool into a habit loop: a Monday "last week by category" image is a passive reminder that costs the user nothing.

## Sketch
- New bot command or chat tool: "send me top merchants every Monday" picks a chart type and cadence (weekly or monthly).
- Reuse the existing chart renderer and the voice-digest scheduler and per-channel opt-in; WhatsApp respects the template window rule.
- One schedule per chart per user, listed and removable from a bot command and from Settings.
- Caption carries one deterministic headline number, no LLM cost.

## Open questions
- WhatsApp outside the 24h window needs an approved template with an image header.
- Cap on schedules per user to avoid spam.
- Should it merge into the voice digest instead of being a separate message?

## Cost estimate
About 3-4 days: schedule table, cron reusing the digest pipeline, command parsing.
