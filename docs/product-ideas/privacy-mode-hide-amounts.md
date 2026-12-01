---
id: privacy-mode-hide-amounts
title: 'Privacy mode: hide balances and amounts on screen with one tap'
status: building
priority: P2
created_at: 2026-11-26
jira_ticket:
orchestration_run: 13f3e8d8-5b72-44e6-9839-4d0511782347
---

# Privacy mode: hide balances and amounts on screen with one tap

## User story
As a user opening the app on a train, in an office or next to a partner, I want to mask every amount on screen with one tap, so that nobody reads my balance or spending over my shoulder.

## Value hypothesis
Money is private. The Wrapped share card already has a "hide amounts" toggle, which shows the need exists, but the app itself has no equivalent. Banking apps offer it, and it is a common reason people avoid opening a budget app in public. It also makes screenshots for support or social posts safe.

## Sketch
- An eye icon in the home header toggles `privacyMode`, persisted locally (MMKV), default off.
- When on, amounts render as `••••` on the dashboard hero, wallet, transactions list, budgets and analytics. Percentages and bar shapes stay visible.
- Route every money render through the one formatter used by the Wrapped "hide amounts" path, so the mask lives in one place instead of per screen.
- Tap and hold on a masked value reveals it for 3 seconds.
- Optional: start masked on every cold start (a setting under Security).

## Open questions
- How many screens format money outside the shared formatter? Those would leak, so an audit comes first.
- Do chart axis labels and tooltips count? Probably mask the tooltips and keep the axes.
- Desktop web: needs a top-bar toggle and a keyboard shortcut.

## Cost estimate
About 3-5 days, mostly the audit of direct money renders plus phone and desktop toggles.
