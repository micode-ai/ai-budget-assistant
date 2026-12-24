---
id: shared-account-deletion-notice
title: 'Tell members when a shared account is deleted or restored'
status: building
priority: P2
created_at: 2026-12-24
jira_ticket:
orchestration_run: 9ffe3207-f1f3-4c47-86ee-87665ea5bd0a
---

# Tell members when a shared account is deleted or restored

## User story
As a member of a shared account, I want to be told when the owner deletes or restores it, so that I don't think my data vanished and can save what I need.

## Value hypothesis
Owners now have 30 days to restore a deleted account (ABA-1016), but other members are told nothing. For a family or small business the account just disappears, which reads as data loss and leads to support messages.

## Sketch
- Push and e-mail to every member on deletion: who deleted it, and the date until which the owner can restore it.
- A shorter notice on restore.
- The deletion confirmation says how many members will be told.
- The app switches a member off the deleted account with an explanation.

## Open questions
- May non-owners export their data during the window, or only ask the owner?
- `AccountContextGuard` still allows reads and writes on a deleted account (listed in Known gaps). That should be fixed first or together with this.

## Cost estimate
About 2 days.
