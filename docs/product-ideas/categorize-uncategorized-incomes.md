---
id: categorize-uncategorized-incomes
title: 'Extend the categorize-uncategorized review to incomes'
status: shipped
priority: P3
created_at: 2026-09-25
jira_ticket: ABA-595
orchestration_run: a55689e4-9ede-4a7c-b6e1-1bd22b2575a4
---

# Extend the categorize-uncategorized review to incomes

## User story
As a user who logs income by voice or by scanning a payslip/receipt, I want the same one-tap "review and categorize" pass that cleans up my uncategorized expenses to also work on my uncategorized incomes, so that my income breakdown analytics aren't full of an "Uncategorized" bucket the way my expenses used to be before this feature shipped.

## Value hypothesis
The categorize-uncategorized pass (ABA-589) exists because receipt scanning and other fast-capture paths tend to leave expenses uncategorized, and because analytics/budgets depend on category data to be useful. Income has the exact same shape of problem: `POST /ai/parse-income` (voice) and the income receipt scan path both create `Income` rows, income categories exist (`get_category_breakdown` and the income category breakdown analytics already group by them), but there is no equivalent review-and-fix pass for incomes — explicitly named as out of scope in the feature's own wiki page ("incomes" is listed first among the stated exclusions). A user with several uncategorized freelance payments or an irregular income mix currently has to categorize each one by hand, one at a time, with no batched review.

## Sketch
- Mirror the existing pass: a new `POST /ai/categorize-uncategorized-income` (or a `type` param on the existing endpoint) that finds the account's uncategorized `Income` rows the same way (`categoryId: null`, `isDeleted: false`, recency-capped), and runs the same cheapest-first (rule table, if income ever gets one) then batched-model flow.
- Reuse the same validator shape (`validateCategorization`) and the same UI component family (`CategorizeReview`) with an `incomes` mode — most of the reducer/apply logic (`categorizeReview.ts`, `applyCategorization.ts`) is entity-shaped generically enough to parametrize rather than fork.
- `default-categories.ts` already mixes income-only names (Salary, Freelance) into the same per-language array used for expenses — this feature would be the first consumer that actually needs to distinguish them, so it may also close that known imprecision as a side effect.
- Entry point: same "Categorize" affordance already on the expenses list, added to the income tab.

## Open questions
- Is the volume of uncategorized income large enough per account to justify its own daily AI-pass budget, or should it share the existing `AI_CATEGORIZE_MAX_PER_DAY` counter with expenses?
- Does this need its own merchant-rule-equivalent (an income "source" field to learn from), or is income too irregular for that kind of rule to pay off?
- Should this ship as a true code fork of the expense flow (faster, more duplication) or a genuine `entityType` parametrization (slower, cleaner) — worth a quick design pass before implementation.

## Cost estimate
3–5 days: mostly reuse of existing validator/review UI; the main cost is deciding fork-vs-parametrize and wiring the income-specific candidate query.
