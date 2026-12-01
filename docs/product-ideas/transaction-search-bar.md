---
id: transaction-search-bar
title: 'Transaction search bar on the Expenses tab'
status: building
priority: P1
created_at: 2026-05-25
jira_ticket:
orchestration_run: a0b041fc-cf32-4e4a-ab0d-7aa87a3fa440
---

# Transaction search bar on the Expenses tab

## User story
As a user with hundreds of transactions, I want to search by keyword (merchant name, description, notes), so that I can find a specific transaction without scrolling through the entire list.

## Value hypothesis
The expenses tab shows a flat chronological list with date/category filters but zero keyword search. A user who wants to find all "Uber" rides or a specific "dentist" payment has no choice but to scroll. The `searchQuery` filter already exists in `expenseStore`'s `filters` state and `getFilteredExpenses()` already applies it against `description` and `notes` — the feature is half-built; only the UI is missing. Adding a search bar closes a table-stakes gap that users of any expense tracker expect.

## Sketch
- Add a `TextInput` search bar below the tab switcher (Expenses / Income) in `app/(tabs)/expenses.tsx`.
- On change, call `setExpenseFilters({ searchQuery: value })` / `setIncomeFilters({ searchQuery: value })` (existing store setters).
- Show a clear "×" button when the field has text.
- The search is instant (local SQLite) — no API call needed.
- The income store has the same `filters.searchQuery` field; wire it up for Income tab too.
- Collapse/expand the search bar with a magnifier icon in the header to avoid clutter when not in use.

## Open questions
- Should search also match category name or tag name, not just description/notes?
- Should the income store's `getFilteredIncomes()` also filter by `searchQuery` (check if it does already)?
- Persist last search query in session, or reset on tab switch?

## Cost estimate
1 day: UI only — the filter logic in the store already works.
