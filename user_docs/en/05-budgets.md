# Budgets

> Set spending limits and track your progress in real time. Create budgets for specific categories or distribute your budget across multiple categories, with customizable periods and automatic alert thresholds.

## Overview

Budgets help you control your spending by setting limits for specific time periods. The app tracks your expenses against these limits and notifies you when you're approaching or exceeding your budget.

![Budget details with category breakdown](../img/budgets.jpg)

## The Plan tab

The third tab at the bottom of the screen is **Plan**. It gathers everything you plan with into short sections, each with a **+** to add something and **See all** to open the full list:

- **Budgets** — your budgets at a glance; **See all** opens **All budgets**, the list described below
- **Goals** — your savings goals
- **Debts & instalments** — what you owe and what is owed to you, with the next payment
- **Subscriptions** — your recurring charges and their next renewals
- **Wishlist** — things you want to buy later
- **Close the month** — review the month and get ready for the next one
- **Tools** — the other planning tools

A section with nothing in it yet invites you to add the first item. If a section cannot be loaded, tap it to try again. If you only have viewing access to an account, the **+** buttons are hidden. On a computer the sections are laid out as a board.

## Budget List

**All budgets** (**Plan → Budgets → See all**) shows all your active budgets:

- **Budget name** and period (Daily, Weekly, Monthly, Yearly, Custom)
- **Progress bar** — visual indicator of spending vs. limit
- **Amount spent** out of total budget (e.g., "2 846 zl of 20 000 zl")
- **Status badge**:
  - **On Track** (green) — spending is within the limit
  - **Over Budget** (red) — spending has exceeded the limit
- **Remaining** amount or overage

> **Note:** If you don't have any budgets yet, you'll see a prompt: "Create a budget to start tracking your spending limits."

## Creating a Budget

### Step-by-step

1. Tap **Create Budget** on **All budgets** (or the **+** button, or the **+** in the Budgets section of the Plan tab)
2. Enter a **Budget Name** (e.g., "Monthly Groceries") — optional: left empty, the budget is named after its category, or after its period ("Monthly Budget")
3. Select the **Currency**
4. Choose a **Budget Mode**:
   - **Overall** — set a single total amount, optionally linked to one category
   - **By Category** — distribute the budget across multiple categories, each with its own limit
5. Enter the **Amount** (Overall mode) or add categories with amounts (By Category mode)
6. Choose a **Period**:
   - **Daily** — resets every day
   - **Weekly** — resets every week
   - **Monthly** — resets every month
   - **Yearly** — resets every year
7. Set **Alert At** threshold (default: 80%) — you'll get notified when spending reaches this percentage
8. Tap **Create Budget**

### By Category mode

In **By Category** mode, you can assign a spending limit to each expense category:

- Tap **Add Category** to pick a category from the list
- Enter the amount for each category
- The total budget equals the sum of all category amounts
- You can add as many categories as needed

## Scanned Receipts and Category Budgets

When a scanned receipt is automatically split across categories — groceries, household items, a bottle deposit — each category's share now counts toward that category's budget, in proportion to the split. A budget on a category that only ever shows up inside a receipt split, like Alcohol or a deposit budget, finally tracks spending instead of always reading zero — and a Groceries budget no longer counts the household items or the deposit from the same receipt.

This applies to receipts you've already scanned, not just new ones — your budget totals, including Spending History, update automatically. There's nothing to rescan.

## Budget Details

Tap any budget to see its full details:

- **Progress visualization** — bar showing spent vs. limit
- **Status** — On Track or Over Budget
- **Category Breakdown** — for multi-category budgets, see each category's progress:
  - Color dot + category name
  - Spent / allocated amounts
  - Per-category progress bar (green/yellow/red based on usage)
- **Subcategories** — if a category you allocated has subcategories (for example Groceries with Bread and Cheese), its line adds up the whole group and shows a breakdown by subcategory underneath, plus a **Without subcategory** row for spending filed directly under the parent. Spending in a subcategory that is also allocated on its own counts in both lines, but the budget's overall total counts every expense only once. The current category structure is used for past periods too, so moving a category changes earlier figures.
- **Period** — the budget's time range
- **Alert Threshold** — the notification trigger point (e.g., 80%)
- **Days Remaining** — how many days left in the current period
- **Projected Total** — estimated total spending by period end based on current pace
- **Active/Inactive** — the current status of the budget

### Actions:
- **Edit** (pencil icon) — modify name, amount, categories, period, or alert threshold
- **Delete** — remove the budget (with confirmation)

## Change the limit for one period

A holiday month or a move does not have to look like a failure. On the budget details, tap **Change for this period** or **Change for next period**, enter the limit and, if you like, a note. It applies to that period only: progress, the forecast, alerts and history use it, and the usual limit comes back afterwards. In the history chart an adjusted period is marked with **\*** and shows both limits. **Back to the usual limit** removes the change.

This needs a connection. Custom budgets have a single period, so edit the amount instead. The category limits of a budget split across several categories stay as they are. Accounts with encrypted amounts do not have this option, and accounts with text encryption have no note.

## Spending History

The **History** card shows how you've performed against this budget over the last 6 periods. It's available for all period types except Custom.

- **Bar chart** — each group shows two bars: your actual spend (colored) and the budget limit (gray) for that period.
  - Green bar — spent within the limit
  - Red bar — exceeded the limit
- **Compliance summary** — e.g., "Over budget 3 of 6 periods" or "Avg savings: $42"
- **Average overage** — if you went over in some periods, shows the average amount by which you exceeded the limit

> **Tip:** Use the history card to spot recurring overspend patterns. If you see 3–4 red bars in a row, consider raising the limit or adjusting your habits for that category.

## Financial Month (Custom Period Start)

By default, Monthly budgets run on the calendar month. If your income arrives mid-month, the account Owner can shift the start day instead — e.g. day 10 makes a monthly budget's period run the 10th to the 9th of the next month. Set it under **Account Settings → Financial Month** (see [Accounts](./09-accounts.md)). The change applies retroactively to past periods and history, without altering any expense or income data.

## Editing a Budget

Tap the **pencil icon** on the budget detail screen to switch to edit mode:

- Change the budget name, currency, period, or alert threshold
- Switch between **Overall** and **By Category** modes
- In By Category mode: add, remove, or change amounts for categories
- Tap **Save** to apply changes, or **Cancel** to discard

## Budget Alerts

The app automatically monitors your budgets and sends notifications:

- **Threshold alert** — when spending reaches your set alert percentage (e.g., 80%)
- **Over budget alert** — when spending exceeds 100%
- Progress bar color changes dynamically:
  - Green — under 80% used
  - Yellow/Orange — 80–100% used
  - Red — over 100% used

> **Tip:** The Monthly Budget card on the Dashboard shows your primary budget status at a glance.

## FAQ

- **Q: Can I have multiple budgets at the same time?**
  **A:** Yes! You can create as many budgets as you need — for different categories, periods, or overall spending.

- **Q: What's the difference between Overall and By Category modes?**
  **A:** Overall sets one total limit (optionally for a single category). By Category lets you set individual limits for each category — useful when you want to track groceries, transport, and entertainment separately within one budget.

- **Q: What happens when a budget period ends?**
  **A:** The budget automatically resets for the new period. Your previous spending data is kept in Analytics.

- **Q: Does the budget track expenses in all currencies?**
  **A:** Each budget is tied to one currency. Only expenses in that currency count toward the budget.

## Reduce a category by a percentage

When you pick one category while creating a budget, choose **10 / 20 / 30% less** than last month, the 3-month average, or the same month last year. The Amount is filled for you; it is a regular budget afterwards.

---

*See also: [Dashboard](./02-dashboard.md) | [Analytics](./06-analytics.md)*

## Month-end close-out

Two days before the month (or your financial month) ends, the app sends a short checklist: uncategorized transactions, possible duplicates and recurring bills not logged yet. Tap a row to fix it on the usual screen; rows tick off as you go. Nothing is sent when everything is tidy. Turn it off in Settings → Notifications → Month-end checklist.

Possible duplicates and recurring bills are listed right in the checklist. Open a record to check it or delete the extra one, or tap **Not duplicates** if they are separate purchases, for example one ticket for each family member: they are not shown again. Next to a recurring bill, **Record** adds this month's payment; a bill you already entered by hand or that came from your bank counts as logged when its name matches.

## Budgets from your history

Once you have at least two full months of expenses, the empty Budgets screen shows **Suggest budgets from my history**. The app proposes a monthly limit per category — the typical (median) monthly spend of your last 3 full months, rounded to a friendly number, in your display currency. Rare or one-off categories and categories that already have a monthly budget are left out. Edit any amount, untick rows you do not want, then tap **Create budgets**.
