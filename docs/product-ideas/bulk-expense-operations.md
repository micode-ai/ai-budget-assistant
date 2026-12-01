---
id: bulk-expense-operations
title: 'Bulk expense operations — multi-select, batch recategorize, bulk delete'
status: shipped
priority: P2
created_at: 2026-05-27
jira_ticket:
orchestration_run: 7f2ada34-22b1-4e68-b110-ed0c44300c30
---

# Bulk expense operations — multi-select, batch recategorize, bulk delete

## User story
As a user who regularly imports bank transactions, I want to select multiple expenses at once and apply a category, tag, or delete them in one action so that I can process 30 "Uncategorized" entries in seconds instead of tapping into each one individually.

## Value hypothesis
Bank import (Wise, mBank, PKO, etc.) lands batches of uncategorized or mis-categorized rows in the Expenses tab. Post-import cleanup is the most tedious part of the import flow. Without multi-select, every correction is 3–4 taps per row. Adding bulk operations turns a 10-minute chore into a 30-second scan.

## Sketch
- Long-press any expense row activates multi-select mode: row gains a checkbox, header changes to show selection count and a Cancel button.
- A bottom action bar slides up with three actions: **Set category** (opens category picker, applies to all selected), **Add tag** (opens tag picker), **Delete** (confirmation alert).
- Tap a row while in multi-select mode to toggle its selection. "Select all visible" button in the header.
- Multi-select mode is scoped to the currently-filtered view — works correctly with active category/merchant/date filters.
- Backend: `PATCH /expenses/bulk` endpoint accepting `{ ids: string[], categoryId?, tagIds?, isDeleted? }` — scoped to `accountId` (same account-scope guard as single-item updates).
- Mobile: extends `expenseStore` with `bulkUpdateExpenses(ids, patch)` — updates in-memory state and fires the API call; offline path queues individual updates via the existing sync queue.

## Open questions
- Should the same multi-select mode apply to the Income tab?
- Should "Add tag" append or replace existing tags?
- Keyboard shortcut on web (Shift+click range select)?

## Cost estimate
1 week: API bulk endpoint + mobile store action + multi-select UI mode + bottom action bar.
