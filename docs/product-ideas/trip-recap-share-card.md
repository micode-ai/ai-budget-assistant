---
id: trip-recap-share-card
title: 'Shareable recap when a trip wallet is closed'
status: building
priority: P3
created_at: 2026-11-18
jira_ticket:
orchestration_run: 1c8a95c7-0d1d-4cb7-8e80-ba55beffe855
---

# Shareable recap when a trip wallet is closed

## User story
As a member of a trip wallet, I want a summary of the finished trip (total, per person, per day, top categories), so that the group sees what it spent and I can share it.

## Value hypothesis
Trip wallets end with settle-up and then go silent. A recap closes the loop, is naturally shared in the group chat, and introduces the app to friends who do not use it.

## Sketch
- When the trip is archived or fully settled, build a recap: total in the display currency, cost per person per day, biggest day, category split.
- Render it with the existing ShareImageCard mechanism as a thin wrapper.
- Entry point on the settled trip screen and a push to all members.
- Include a referral link, consistent with other share cards.

## Open questions
- Multi-currency trips: only converted amounts with known rates, flagged as approximate otherwise.
- Privacy: show amounts per member or only group totals?
- Desktop layout is needed in the same task.

## Cost estimate
About 3 days: a pure assembler, a share wrapper and one entry point.
