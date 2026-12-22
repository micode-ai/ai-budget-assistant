---
id: private-expense-in-shared-account
title: 'Mark an expense private in a shared account (gifts and surprises)'
status: building
priority: P2
created_at: 2026-12-17
jira_ticket:
orchestration_run: 82e35437-5c64-40d2-826c-a86e3fbe37bc
---

# Mark an expense private in a shared account (gifts and surprises)

## User story
As a partner in a shared household account, I want to mark an expense as private, so that a gift or surprise does not show up in my partner's feed, notifications or search while it still counts toward the shared budget.

## Value hypothesis
Couples and families share one account to see the real household total, but occasionally buy something the other must not see (birthday, ring, trip). Today the only options are logging it in a personal account, which breaks the shared budget, or not logging it at all, which breaks the data. Privacy-with-totals removes the reason to skip logging.

## Sketch
- `isPrivate` toggle on the expense form for editor/owner roles in non-personal accounts.
- Other members see only a "Private expense" row with the amount hidden but included in totals and budgets; no merchant, note, receipt, location or comments.
- Excluded from the family feed, large-expense notifications, shared-account attribution detail and member-facing exports.
- Optional "reveal on date" so a surprise opens itself after the birthday.
- Server-side redaction, not a UI-only gate, in every read path (list, search, chat tools, MCP, public API, digests).

## Open questions
- Can the account owner still see everything (admin override), or is privacy absolute?
- Redaction has to cover many read paths (AI chat, bots, reports, exports): this is the real cost and the real risk.
- Does hidden-amount-but-counted leak the figure via budget deltas? Possibly acceptable.

## Cost estimate
About 1.5 weeks, mostly the server-side redaction audit across read paths.
