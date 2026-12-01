---
id: cross-account-analytics
title: 'Consolidated analytics view across all accounts'
status: dropped
priority: P2
created_at: 2026-06-02
jira_ticket:
---

# Consolidated analytics view across all accounts

## User story
As a user with both a personal and a business account, I want to see a combined analytics summary for all my accounts, so that I know my total spending and net worth at a glance without switching accounts.

## Value hypothesis
Every analytics, budget, and insights screen is scoped to the currently active account (`X-Account-Id` header). Switching accounts requires tapping the `AccountSwitcher`, which reloads all data. Users with multiple accounts — a very common scenario for freelancers (personal + business) or couples (individual + shared) — have no way to see total cash flow, combined net worth, or aggregate category spending without manually adding up per-account numbers. The i18n files already have an `allAccounts` key (currently used only for wallet transfer filters) suggesting this was anticipated.

## Sketch
- Add an "All accounts" pseudo-option to `AccountSwitcher` that sets `currentAccountId = null` (or a sentinel value).
- When in "all accounts" mode, analytics screens aggregate data from all accounts the user is a member of (fetched in parallel, merged client-side via `expenseStore` + `incomeStore`).
- Show a total net balance card (sum of all wallet balances converted to base currency) at the top.
- Category breakdown merges categories by name across accounts (same name = same bar, different accounts stacked or summed).
- Budget tab is hidden (budgets are per-account), replaced by a cross-account spending trend.
- API: no new endpoints — the client calls existing endpoints per-account in parallel and merges.
- Currency conversion: reuse the existing `exchangeRateStore` and `sumConverted` utility.

## Open questions
- How should conflicting categories across accounts be handled (e.g., "Food" in personal vs "Food" in business)?
- Should "all accounts" mode be available to viewers of shared accounts, or only account owners?
- Performance: if a user has 5 accounts, this fires 5 parallel API calls — is that acceptable or do we need a server-side aggregate endpoint?

## Cost estimate
3–5 days: AccountSwitcher "all accounts" mode, parallel store hydration, merged analytics computation, UI updates for accounts that have no budget in aggregate mode.
