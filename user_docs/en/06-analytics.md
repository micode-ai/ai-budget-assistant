# Analytics

> Visualize your spending patterns with interactive charts. Filter by time period and currency, drill down into details, and get AI-powered insights to understand your finances better.

## Overview

The **Analytics** tab provides a comprehensive view of your spending through charts, insights, and data exploration. All data is based on your expenses in the selected account.

![Analytics screen with your spending story and income by category](../img/analytics.jpg)

## Time Range & Filters

At the top of the Analytics screen:

- **Time range toggle**: **Week** | **Month** | **Year**
- **Currency filter**: **All** currencies, or select a specific one (USD, EUR, PLN, etc.)

If your account has a **Financial Month** (for example, starting on payday, the 10th), the **Month** view follows it: *October* then covers 10 October – 9 November, and the exact dates are shown under the month name. Comparisons with earlier months and the monthly bars use the same periods. Week and Year views stay on the calendar.

The selected range affects all charts and insights below.

## Summary Cards

- **Total Spent** — your total expenses for the selected period
  - **vs. last period** — "more than last week/month/year" or "less than last week/month/year" with percentage
  - **vs. 3-month average** — shown below the period comparison once you have at least 1 prior full month of data, e.g. "18% above 3-month avg" (green = below average, red = above average)
- **Avg per Day** — average daily spending

While the period is still running, both comparisons use the same days: on the 5th, your first five days are compared with the first five days of the previous period (and of the last three months), so an unfinished month never looks like a big saving. **Avg per Day** counts only the days so far. The "3-month average" line appears in the Month view.

## Income vs Spending

Shows what you **earned**, **spent** and **kept** in the selected period, and the share of your income you kept (the savings rate). If you spent more than you earned, the last figure reads **Overspent**. Below, bars compare income and spending month by month: the last 6 months in the Month view, every month of the year in the Year view.

## Fixed vs Flexible

Shows how much of your spending is **fixed** — money that leaves every period anyway — and lists the largest fixed costs. An expense counts as fixed when it is a recurring expense, or when it matches one of your active subscriptions in the subscription manager (same name, or same category and amount). Everything else is flexible. To have rent or another regular payment counted as fixed, mark it as recurring or add it as a subscription. Charges the subscription manager books automatically on a renewal always count as fixed, even after you rename them or cancel the subscription.

You can also mark a whole expense category as fixed: open **Settings → Categories**, edit the category (for example *Housing*) and turn on **Count as a fixed cost**. This applies to the current account and is shared with its members; on a split receipt only the part in that category counts.

## Next 30 Days

Shown while you are looking at the current period. It is an estimate of your balance for each of the next 30 days: today's wallet balance, plus income that arrives every month, minus subscription renewals and recurring expenses on their dates, minus a typical day of everyday spending. If the balance would drop below zero, the card says from which day, and the bars below the line show it. **Coming up** lists the next payments and income. Savings-goal contributions are not subtracted, and income that does not come monthly is not counted, so treat the figure as a guide, not a promise. Planned purchases and money you owe with a due date are subtracted on their dates too (overdue ones today); money others owe you is not counted. To see the forecast with it, turn on **Count money owed to you** on the card: what is still owed is then added on each due date (overdue ones today). Likewise, **Count irregular income** adds the average day of income that does not come monthly (freelance work, refunds) over recent months; it appears only when there is such income.

## What Changed

In the month view, a **What changed** card lists the three categories that grew most and the three that shrank most compared with last month, with the amount and its share of the change. While the month is in progress, it is compared with the same days of last month.

## Year over Year

In the month and year views, this card compares the period with the same period a year earlier: the total and the top categories, each with what you spent then and the change. While the period is still running it compares the same number of days, so the first week of this month is set against the first week of the same month last year. More spending reads red, less reads green; a category you did not spend on last year is marked **new**. If your account has a **Financial Month**, "the same month last year" is that financial month. The card appears once there is spending in last year's period.

## When I Spend

A grid of your recent days, one column per week and one row per weekday, shaded by how much you spent that day — the darker, the more (each shade is a quarter of your spending days). On a computer it covers the last 12 months; on a phone, as many recent months as fit at a readable size. Tap a day to see its date and total; otherwise the card names your biggest day. Below it, **Average by day of the month** shows how much you spend on each day of the month on average over the past months, and which three days take the most. If your account has a **Financial Month**, day 1 is its first day — payday. The app has no time of purchase for transactions, so the card works with days, not hours. It appears once you have at least 14 days with spending.

## All Accounts

Open **All accounts** from the Analytics tab to see all the accounts you belong to together, in your display currency. Pick a period (this month, last month, this year, last year or a custom range) and you get **Spent**, **Income** and **Net** with a comparison to the previous period, what each account contributed, spending and income by category, and the months as stacked bars.

- **Switch accounts on and off.** Turn off an account you do not want counted - for example a shared account that another member also counts. The choice is kept on this device. Investment accounts start switched off.
- **Categories are merged by name.** "Groceries" in two accounts becomes one row.
- **Encrypted accounts.** A fully encrypted account cannot be read and is not included. With text encryption, a category you renamed yourself shows as **Other**.
- **Not counted as spending or income:** planned expenses, amounts you are owed from a split bill, and transfers between your own accounts that are included.
- **Groups (Pro).** Save a set of accounts as a group - for example "Rentals" - and compare the accounts inside a group side by side. You can keep up to 20 groups; deleting a group never touches your accounts or their data. Groups are a Pro feature: after a downgrade your groups are hidden (not deleted) until you upgrade again.

## Net Worth

Open it from the **Net worth** entry on the Analytics tab, or by tapping the **Net Capital** card on the home screen. It adds up everything you have across all your accounts — the money in every wallet, the market value of your investments and the money others owe you — minus your own debts, in your display currency. You see the change since last month and since a year ago, the four parts, and the last 12 months as bars: each past month is rebuilt from your records and that month's exchange rates, so the history is there from the first day. A paler bar means some investments were valued at their purchase price because there was no market price for that date. Under **Accounts** you can switch an account off — for example a shared account that another member also counts in their own net worth; the choice is kept on this device. A fully encrypted account cannot be read and is not counted.

## AI Insights Carousel

A horizontal scrollable carousel of AI-generated insights (Pro plan required):

- **Spending Anomalies** — unusual spending detected (e.g., "78% more than usual on Transport")
- **Budget Predictions** — when your budget is projected to run out
- **Savings Opportunities** — suggestions for reducing spending
- **Category Comparisons** — how your spending compares across categories
- **Trend Changes** — significant shifts in spending patterns

Each insight card has severity: critical (red), warning (yellow), or info (blue).

> **Note:** Free plan users see a prompt to upgrade: "Upgrade to Pro for AI insights."

## Charts

### Income by Category (Donut Chart)

- Breaks down your income by category for the selected period
- Shows only when you have income entries with categories (e.g., Salary, Freelance, Dividends, Rental)
- Color-coded in a green/teal palette to distinguish from expense charts
- Uncategorized income is grouped as "Other"
- Appears above the spending trend chart
- Income categories work the same way: parents show the total of their subcategories, and tapping one drills into it.

### Spending Trend (Bar Chart)

- Shows daily or monthly spending over the selected period
- Interactive: tap any bar to drill down into that time segment

### Spending by Category (Donut Chart)

- Category breakdown with percentages
- Color-coded by category
- Tap a slice of a parent category (marked ›) to drill into its subcategories; tapping a slice without subcategories only highlights it
- **Subcategories roll up** — the donut shows top-level categories only, and a parent's amount includes its subcategories. Parents with subcategories are marked with ›. Tap one (the slice or its row) to redraw the donut for that parent: its subcategories, plus “<Parent> (no subcategory)” for spending recorded on the parent itself. Tap the breadcrumb “All categories › <Parent>” to go back. The drill resets whenever the analytics data is rebuilt — a new or edited transaction, a sync, a language change, or a change of period, account or currency. Spending on a deleted subcategory stays a separate top-level slice, because the app does not keep deleted categories on the device. “vs average” chips for a parent use the rolled-up amount. The same works on the desktop web analytics cards.

### Budget vs Actual (Grouped Bar Chart)

- Side-by-side comparison of budget limits vs. actual spending
- Shows **On Track** or **Over Budget** per category
- Only appears if you have active budgets

### Spending by Day of Week (Weekday Chart)

- Pattern analysis showing which days you spend the most
- Bars show the average per day (a month with five Saturdays does not skew it); insight: "Saturdays: 31% of spending"

### By Merchants

- Top merchants where you spent money in the selected period
- Shows up to 8 individual merchants; the rest are grouped as "Other"
- Only appears when at least one expense has a merchant value
- Names that differ only in capital letters or spaces (*Lidl*, *LIDL*) count as one merchant; under each name you see how many purchases you made there and the average purchase

If the same shop appears under several names, open **Settings → Merchants** to tidy them up: tap **Select**, tick the variants, and **Merge** them into one name. The app also suggests likely groups (for example several *Biedronka* entries) that you can merge in a single tap — so they count as one merchant in these charts.

### Habits

Merchants you buy from often in small amounts (at least 12 purchases over the last 90 days, spread across at least 6 weeks). For each you see the number of visits, the average purchase, the monthly cost and a yearly figure. The yearly figure is only a projection at this pace — it is not a forecast or a judgment.

### By Member

- Who created how much of the spending in the selected period.
- Only appears on shared accounts with at least two members who have spending.

### By Tags / By Projects

- **Tag Breakdown** — spending grouped by your custom tags
- **Project Comparison** — spending grouped by projects
- Helps track themed spending (e.g., all #coffee expenses or "Vacation" project costs)

## Drill-Down

Tap any chart element to explore deeper:

1. **Year** view — tap a month bar to zoom into that month
2. **Month** view — tap a week to zoom into that week
3. **Week** view — tap a day to see daily transactions
4. **Day** view — see individual transactions

Use the **Back** button to navigate up through levels.

## Quick Insights

Below the charts, you'll find text-based quick insights:

- **Top Category** — your highest spending category this period
- **Peak Spending Day** — the day with the most spending
- **Daily Budget Tip** — recommended daily spending to stay on track
- **Receipt Savings** — total amount saved from discounts. Tap it to see which stores gave you the biggest discounts and the receipts they came from.
- **Deposits Paid** — total returnable-packaging deposit ("kaucja"/"Pfand"/"statiegeld") paid on scanned receipts. Tap it for the same store/receipt breakdown. This is what you paid at checkout, not a refund — returned bottles and cans aren't tracked.

Both rows only appear once you have a discount or deposit recorded for the period, and only when your account isn't fully encrypted (in that case the app can't read the figures to break them down).

## Top Receipt Items

A table showing your most frequently purchased receipt items:
- Item name
- Total spent
- Number of purchases

## Export

Tap **Export Report** to open the [Export & Reports](./16-export-reports.md) screen where you can generate PDF, Excel, and CSV reports, view monthly digests, and manage data backups.

## Child costs

See what each child costs you, without any guessing.

- **Add children:** Settings > Reference data > Children. Only a name and a colour are stored. Archive a child instead of deleting; their expenses stay attributed.
- **Per account, delete or archive:** children belong to the account you are in (the screen names it) — each account, including a shared one, has its own list. A child with no costs attributed yet can be deleted (open it and tap **Delete child**); one with costs can only be archived, so the costs keep it. On an encrypted account a child’s name is stored encrypted: unlock encryption in **Settings → Security** first, or the app says so instead of saving.
- **Created in the wrong account?** Open the child and tap **Move to another account**, then pick the account (one where you can edit). Only a child with no costs attributed can move; moving into an encrypted account needs encryption unlocked.
- **A category for a child:** open the child and pick **Categories of this child** (for example a category named after the child, or "School"). Every expense in those categories goes to the child automatically — the ones already recorded as soon as you save, and new ones as they arrive (bank imports by the next morning). Expenses you attributed by hand, or with receipt lines assigned, are never changed; removing a category takes back only what the rule added. An expense where the category is just one part of a split receipt is not attributed automatically.
- **Attribute a whole expense:** on a new or existing expense choose one or more children. With several children the amount is split equally unless you edit the shares. An expense uses whole-expense attribution or receipt-line attribution, not both; the app asks before switching.
- **Attribute receipt lines:** after scanning a receipt, assign individual lines (diapers, school supplies) to a child. The app remembers your choice and suggests it next time. A suggestion is never applied without you. "Extract items" keeps the attribution of products that are still on the receipt and tells you how many it could not carry over.
- **Bulk:** select several expenses and choose Assign to child. Expenses with line attribution are skipped and the count is shown.
- **Totals:** the child screen (and a card on the Analytics tab) shows this month, this year and a category breakdown in your display currency. A total marked with ≈ includes an approximation because an exchange rate was missing; such amounts are left out rather than guessed. Planned expenses and split-bill receivables are not counted.
- **800+ and coverage:** when an income looks like the 800+ benefit (for example "800+" or "rodzina 800" in the description) the app offers to mark it for a child. Coverage is the benefit received divided by what that child cost in the same period.
- **Share card:** create a picture of a child's totals. The child's name is hidden by default; you can switch it on.
- **Statement PDF (Pro, editors):** a summary of a child's costs for a period of up to 24 months, with totals, a monthly and category breakdown, the list of expenses and the receipts. Every page carries a footer saying it was prepared in the app from data entered by the user, and the "data as of" time. It is a summary of your own records, not a legal document and not certified. It contains only what has reached the server, so the app syncs first and asks you to wait if something is still pending. It is not available on accounts with end-to-end encryption.
- **Separated parents:** keep the children on a personal account, so the other parent does not see your other spending. A shared account shows everything to all members.

## Car costs

When the account has a vehicle, the **Vehicles** card shows what each one cost over the last 12 months, the average per month, and the two largest kinds of cost (for example fuel and insurance). It does not follow the period filter above. Tap a vehicle to open its screen: choose a period (3, 6, 12 months, 2 years or all time) and see the total, the monthly average, all costs per km and fuel consumption; costs by month as bars (tap a month to see only its costs); a breakdown by kind (tap a kind to filter the list); consumption between full tanks as a line; and every fill-up and cost, each opening its expense. Amounts are in your display currency; ones without an exchange rate are listed but left out of the totals. **Manage** opens Settings → Vehicles, where you also mark costs — see [Settings](./11-settings.md).

## FAQ

- **Q: Why don't I see any charts?**
  **A:** Charts appear after you have expense data. Add some expenses first, then check Analytics.

- **Q: How are AI insights generated?**
  **A:** Insights are generated by analyzing your spending patterns, comparing with historical data, and identifying anomalies. This requires a Pro or Business subscription.

---

*See also: [Budgets](./05-budgets.md) | [Spending Story](./08-spending-story.md) | [Export & Reports](./16-export-reports.md)*

## Bills this month

The Analytics tab lists your subscriptions, recurring expenses, instalment payments and borrowed debts for the current month, sorted by due date, with the total still to pay. A bill ticks itself when you book a payment with the same name and a similar amount (within about a quarter), including payments captured from bank notifications and imports. If a payment only looks similar, the row says so but stays unpaid. Overdue bills are highlighted; tap a row to open it.

A recurring expense is different: its bill ticks off as soon as a payment with the same name arrives, whatever the amount, because water, electricity or gas change every month. While it is unpaid, **Record** next to it opens the expense form with last time's amount.

If a payment of a payment plan is already in your expenses, the row shows that expense and a **Link** button. Tap it to tie them together. When the expense also repeats every month, the app offers to stop the repeat, so the bill is not counted twice.

## Essential vs flexible

The Analytics tab shows how much of this month's spending is essential and how much is flexible, with a six-month trend. Common categories such as groceries and utilities start as essential, and entertainment or shopping as flexible. Tap "Show categories" and choose a label for any category; a subcategory follows its parent. Categories without a label are counted separately. It is a planning aid, not a judgement.

## Month calendar

On the Analytics tab, with the month range selected, a calendar shows each day shaded by how much you spent (compared with your typical spending day, so one big purchase does not hide the rest). Tap a day to see its transactions; on the desktop web app hover a day to see its total. Planned expenses and split receivables are not counted.
