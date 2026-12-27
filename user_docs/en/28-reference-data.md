# Reference Data

> Categories, merchants, tags, and projects are the building blocks for organizing your expenses. Manage them all from **Settings → Reference Data**.

## Overview

All four types of reference data are managed from a single hub in Settings. The interface is consistent: **tap a row to edit**, tap **+** to add, tap the **trash icon** to delete.

![Reference data hub with categories, merchants, tags and projects](../img/reference-data.jpg)

> **Viewer** role: Members with Viewer access can browse reference data but cannot add, rename, or delete.

## Categories

Categories classify your expenses and income. Each has a name and a color.

- Tap a category row to rename it or change its color
- Category names must be unique within a type, so renaming one to a name another category already uses is rejected with an explanation
- Tap **+** next to "Expense Categories" or "Income Categories" to create a new one
- Tap the trash icon to delete a category
  - Deletion is blocked if the category is in use by active expenses or budgets
  - System (predefined) categories cannot be deleted
- If a category you assigned does not appear on your other devices, open the app once while online — assignments are re-sent automatically
- A category that is still used by expenses, budgets or sub-categories cannot be deleted — delete or reassign those first

**Tip:** Use distinct colors for categories you want to spot quickly in charts.

### Merging categories

To combine two categories, open a category, tap **Merge into another category** and pick the category that takes over. Everything moves there: transactions, sub-categories and budget limits (limits in the same budget are added together). The merged category is then deleted. This cannot be undone and needs an internet connection.

When deleting a category is blocked because it is still in use, the message offers **Merge into another category** as the way out. Only owners and editors can merge, and only categories of the same type (expense into expense, income into income). Built-in categories cannot be merged away, but other categories can be merged into them.

### Archiving categories

No longer use a category but want to keep its history? Open it and tap **Archive**. It disappears from the pickers when you add transactions and budgets, and automatic categorization stops choosing it. Its subcategories are archived with it. Past records, analytics, budgets and recurring payments stay as they are.

Archived categories are listed at the bottom of the screen; tap **Restore** to bring one back. Creating a category with the same name restores it too. A merchant rule pointing at an archived category is paused until you restore the category or delete the rule. Archiving needs an internet connection.

## Merchants

Merchants are created automatically when you add expenses — from manual entry, receipt scanning, or voice input. Use the Merchants screen to clean up duplicates or fix typos.

- Tap a merchant row to rename it
- Renaming merges all existing expenses with the old name under the new name (bulk update)
- Deleting removes the merchant name from all matching expenses (the expenses themselves are kept)

> You cannot create merchants manually — they appear automatically as you add expenses.

### Category rules

The app learns from your corrections. Every time you change the category of an expense that has a merchant name, a **category rule** is saved automatically. The next time that merchant shows up — in an imported bank statement or Wise CSV, a scanned receipt, or an auto-captured bank notification (Android) — the app applies your rule and assigns the category without any manual fix.

- One unusual purchase does not change the rule: if a merchant already has a usual category, a new one is learned only after three of its latest ten expenses are in it
- Learned rules appear in the **Category rules** section at the bottom of the Merchants screen
- Each row shows the merchant name and the category it maps to
- Tap the trash icon to delete a rule (the app will no longer auto-assign that category)
- Tap the refresh icon next to a rule to **reapply** it — this finds that merchant's expenses already filed under a different category and offers to move them into the rule's category too, so older expenses catch up with rules you taught later
- Rules are stored on the server and sync across all your devices

**Example:** You import a Revolut statement and fix "AMAZON" → Shopping. Next month's import automatically puts Amazon transactions in Shopping.

### Monthly merchant caps

Set a monthly cap for one merchant on the Merchants screen (tap **+** in the *Monthly merchant caps* card). A thin bar shows this month's spending at that merchant, and you get a notification at 80% and 100%. Caps do not change your budgets.

- Tap the **›** arrow on a merchant row (or the merchant name on an expense, or a merchant in Analytics) to open its page: total spent, this year, average basket, visits, first and last purchase, a 12-month chart, the category rule and monthly cap, and every purchase

## Tags

Tags let you label expenses with free-form keywords that cut across categories.

- Tap **+** to create a tag (enter a name and choose a color)
- Tap a tag row to rename it or change its color
- Tap the trash icon to remove the tag from all expenses

**Tip:** Use tags for short-lived tracking: "Business trip", "Renovation", "Gift budget".

## Projects

Projects group expenses by goal or activity — client work, travel, home renovation, and so on.

- Tap **+** to create a project (name, optional description, color, optional budget limit)
- Tap a project row to open its detail screen
  - See all linked expenses, total spent, and budget remaining
  - Use the **pencil icon** (top right) to edit the project
  - Use the **trash icon** (top right) to delete it
- To link an expense to a project, open the expense and choose a project in the Project field

**Tip:** Set a budget on a project to track spending against a target and see the remaining amount.

---

*See also: [Expenses & Income](./03-expenses-and-income.md) | [Analytics](./06-analytics.md) | [Settings](./11-settings.md)*
