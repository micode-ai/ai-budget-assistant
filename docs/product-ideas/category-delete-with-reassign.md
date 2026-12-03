---
id: category-delete-with-reassign
title: 'Delete or merge a category that still has transactions by moving them to another one'
status: building
priority: P2
created_at: 2026-12-03
jira_ticket:
orchestration_run: bcbefba8-b41f-4f7e-a42d-e30211a952f9
---

# Delete or merge a category that still has transactions by moving them to another one

## User story
As a user tidying up my categories, I want to delete a category that already has transactions and choose where those transactions go, so that I don't have to re-categorize them one by one or live with a duplicate category forever.

## Value hypothesis
Today `CategoriesService.remove` refuses with a 409 whenever a category has expenses, incomes, budget allocations, splits or children, and the app only shows a "has records: N expenses..." alert. The user is stuck: the only exit is bulk-recategorizing by hand. Duplicate categories ("Food" vs "Groceries") are the most common mess after imports and bot use, and they split analytics and budgets. A one-step "merge into" removes the dead end.

## Sketch
- When the 409 comes back, replace the dead-end alert with a sheet: "Move N expenses, M incomes and budget allocations to ..." plus a category picker (same type only), then delete.
- New server endpoint `POST /categories/:id/merge` with `{ targetId }` that runs in one `$transaction`: repoint expenses, incomes, `BudgetCategory` (summing when the target already has an allocation), `ExpenseCategorySplit` rows and children, then soft-delete the source. Bump the account chat-cache version.
- Mobile reuses the existing local `mergeCategoryInto` repository helper so the offline copy converges, and queues the server call.
- Merchant rules pointing at the source category are re-pointed to the target.
- Block merging E2EE-encrypted rows the same way `move` does, and viewers via `ViewerBlockGuard`.

## Open questions
- How are budget allocations merged when both categories have one: sum or keep the larger?
- Should the merge be undoable for a short window (a revision log row per moved expense)?
- Parent/child categories: move children under the target or flatten them?

## Cost estimate
About 3-5 days: one transactional endpoint with specs, a picker sheet on phone and desktop settings, and the offline queue handling.
