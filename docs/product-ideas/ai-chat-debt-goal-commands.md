---
id: ai-chat-debt-goal-commands
title: 'AI chat commands for debts and savings goals'
status: shipped
priority: P2
created_at: 2026-05-21
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/112
orchestration_run: 702a3af1-222b-40d5-bdc9-5136593bf29d
---

# AI chat commands for debts and savings goals

## User story
As a user who manages debts and savings goals, I want to record a debt repayment or update a goal balance by typing a natural-language message in the AI chat, so I don't have to navigate to the relevant screen every time.

## Value hypothesis
The AI module already has 7 function-calling tools (`create_expense`, `create_income`, `create_budget`, `create_category`, `get_expenses`, `get_budget_status`, `get_category_breakdown`). Debts and goals are two frequently used features with their own screens, but the AI has no awareness of them. Users already trust the AI to log expenses — extending that trust to "Record that Sarah repaid me $80" or "Add $200 to my vacation goal" is a natural step that dramatically expands the daily utility of the chat tab.

## Sketch
- Add 4 new OpenAI function definitions in `apps/api/src/modules/ai/services/chat.service.ts`:
  - `record_debt_repayment(debtId, amount, date)` — marks partial or full repayment; triggers `DebtsService.recordRepayment()`.
  - `create_debt(contactName, amount, currencyCode, direction, dueDate?)` — creates a new lent/borrowed entry.
  - `get_debt_summary()` — returns total lent, total borrowed, and overdue count (read action, no confirmation needed).
  - `update_goal_balance(goalId, newAmount)` — calls `GoalsService.updateGoal({ currentAmount })`.
- Write/read actions follow the existing confirmation flow pattern (confirmation card → user accepts → execute).
- Language detection already works for all 8 locales — no extra work needed there.
- Add goal and debt context to the AI system prompt so it can resolve "my vacation goal" to the correct goal ID.

## Open questions
- How does the AI resolve ambiguous debt names like "John" when there are two debts with contacts named John?
- Should `get_debt_summary` be account-scoped or user-scoped (debts are per-account)?
- Is injecting all goal names into the system prompt feasible if the user has 10+ goals, or should the AI call `list_goals` first?

## Cost estimate
3–4 days: 4 function definitions + service wiring + system-prompt context + UI confirmation cards for the 2 write actions.
