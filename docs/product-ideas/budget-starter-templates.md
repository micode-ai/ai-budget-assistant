---
id: budget-starter-templates
title: 'Budget starter templates for new users (50/30/20, envelope, etc.)'
status: dropped
priority: P2
created_at: 2026-06-09
jira_ticket:
---

# Budget starter templates for new users (50/30/20, envelope, etc.)

## User story
As a new user who wants to start budgeting but doesn't know where to begin, I want to choose a pre-made budget template so that I can get a sensible starting point in one tap instead of building everything from scratch.

## Value hypothesis
The new-budget flow (`budget/new.tsx`) requires users to name a budget, pick a period, enter an amount, and optionally assign categories — no guidance on what amounts make sense. Many users open the form, feel overwhelmed, and don't create any budgets. Pre-made templates (e.g., "50/30/20 rule" pre-fills three budgets: Needs at 50% of income, Wants at 30%, Savings at 20%) reduce the decision burden. Templates are a common onboarding tactic in Mint, YNAB, and Copilot. The accounts that have at least one active budget have dramatically better retention metrics — any friction removed here compounds.

## Sketch
- Add a `Templates` tab or "Start from template" link at the top of `budget/new.tsx` (or a modal bottom-sheet accessible from the budgets index screen).
- Templates defined client-side (no API needed) in `src/utils/budgetTemplates.ts` as a typed array of `BudgetTemplate`: name (i18n key), period, description, and an array of budget entries (each with a label key, percentage of income, and suggested category type — `needs`/`wants`/`savings`/`debt`).
- On template selection: show a "Monthly income" prompt (pre-filled from last month's average income if available), then compute amounts and display all template budgets for confirmation — user can tweak before saving.
- On save: batch-create all budgets via the existing `POST /budgets` endpoint in sequence (no new API needed).
- Initial templates: **50/30/20** (3 budgets), **Zero-based** (one budget per category), **No-spend challenge** (single daily limit budget).

## Open questions
- Should template amounts auto-adjust when the user changes their income estimate in the template preview?
- What if the user already has budgets — should templates add to existing budgets or warn about duplication?
- Should templates be localised to market (e.g., Polish users see PLN defaults)?

## Cost estimate
2 days: template definitions + template picker UI + income prompt modal + batch-create flow + i18n for 9 locales (only label keys, amounts computed from income %).
