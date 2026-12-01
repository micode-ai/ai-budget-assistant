---
id: cash-spending-gap-after-atm-withdrawal
title: 'Cash after an ATM withdrawal: track what is left and prompt for the rest'
status: dropped
priority: P2
created_at: 2026-11-26
jira_ticket:
---

# Cash after an ATM withdrawal: track what is left and prompt for the rest

## User story
As someone who still pays in cash for part of the month, I want an ATM withdrawal to open a cash pot that I can see running down, so that cash spending does not disappear from my budget.

## Value hypothesis
A withdrawal is imported or captured as one large expense, and the cash spending that follows is almost never logged, so categories under-report exactly where people lose track. Treating the withdrawal as a transfer into a cash pot and asking about the remainder turns an invisible gap into a prompt.

## Sketch
- When an imported or push-captured expense looks like an ATM withdrawal (merchant wording rules, as for existing merchant rules), offer "Move to cash" instead of counting it as spending.
- That creates a transfer into a cash account (account transfers already exist), so the money stays on the wallet screen.
- Logging cash expenses against the cash account shows "Cash left: 340 zł".
- After a week without logging, a gentle push: "You took out 600 zł on the 3rd. 340 zł is logged. Add the rest?" with a one-tap "Log the rest as Other cash".

## Open questions
- Detection needs per-bank wording across Polish, German and Revolut imports; start with an explicit prompt on any expense in an "ATM" or "Cash" category rather than guessing.
- Does moving to cash double count against the true-up flow (`wallet-balance-true-up`)? The two should share the adjustment path.
- Some users want withdrawals counted as spending. Make "Move to cash" a suggestion with a remembered choice.

## Cost estimate
About 1.5 weeks: detection suggestion, a cash account preset, the prompt push; transfers and wallet UI are reused.
