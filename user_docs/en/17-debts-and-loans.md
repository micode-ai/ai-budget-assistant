# Debts & Loans

> Track money you lend and borrow. See who owes you, who you owe, record repayments, and monitor due dates — all integrated with your expenses and income.

## Overview

The Debts & Loans feature lets you track two types of financial obligations:

![Debts and Loans screen with money lent and borrowed](../img/debts.jpg)

- **Money Lent** — money you gave to someone (recorded as an expense with debt flag)
- **Money Borrowed** — money someone gave to you (recorded as an income with debt flag)

Repayments work the same way:
- When someone **repays you**, it's recorded as income linked to the original debt expense
- When **you repay** someone, it's recorded as an expense linked to the original debt income

Debt status is computed automatically:
- **Active** — there is still an outstanding balance
- **Paid** — the debt has been fully repaid
- **Overdue** — the due date has passed and the balance is still outstanding

## Creating a Debt

The quickest way to add a debt is from the **Debts & Loans** screen:

1. Open the **Debts & Loans** screen (from the Dashboard widget or Settings)
2. Tap the **+** button in the bottom-right corner
3. Choose **Lend money** or **Borrow money**
4. Fill in the amount, description, contact name, and optional due date
5. Tap **Save**

You can also create debts manually from the expense or income forms (see below).

## Lending Money

### Step-by-step

1. Go to **Transactions** and tap the **+** button
2. Select **Manual Entry**
3. Enter the **amount** you are lending
4. Enter a **description** (e.g., "Loan to John")
5. Enable the **I lent money** toggle
6. Enter the **contact name** — who you are lending to
7. Optionally set a **due date** — when you expect to be repaid
8. Tap **Save Expense**

The expense will be marked as a debt and appear in the Debts & Loans screen.

> **Note:** The amount affects your wallet balance as a regular expense (money out).

## Borrowing Money

### Step-by-step

1. Go to **Transactions**, switch to the **Income** tab, and tap **+**
2. Enter the **amount** you are borrowing
3. Enter a **description** (e.g., "Loan from Maria")
4. Enable the **I borrowed money** toggle
5. Enter the **contact name** — who you are borrowing from
6. Optionally set a **due date** — when you need to repay
7. Tap **Save Income**

The income will be marked as a debt and appear in the Debts & Loans screen.

> **Note:** The amount affects your wallet balance as regular income (money in).

## Recording a Repayment

### When someone repays you (for money lent)

1. Open the original **expense** (the loan you gave)
2. Tap **Record Repayment**
3. You will be redirected to a new income form pre-filled with the contact name and currency
4. Enter the **repayment amount** (can be partial)
5. Tap **Save Income**

### When you repay someone (for money borrowed)

1. Open the original **income** (the loan you received)
2. Tap **Record Repayment**
3. You will be redirected to a new expense form pre-filled with the contact name and currency
4. Enter the **repayment amount** (can be partial)
5. Tap **Save Expense**

> **Tip:** You can record multiple partial repayments. The remaining balance updates automatically.

## Debts & Loans Screen

Access the Debts & Loans screen from **Settings > Debts & Loans**, or by tapping the debt widget on the Dashboard.

### Summary Cards

At the top of the screen, two summary cards show:
- **People owe you** — total remaining amount others owe you (green)
- **You owe** — total remaining amount you owe others (red)

Amounts are automatically converted to your base currency using current exchange rates.

### Tabs

Switch between two views:
- **Money Lent** — debts where you lent money to others
- **Money Borrowed** — debts where you borrowed money from others

### Filter Chips

Filter debts by status:
- **All** — show all debts
- **Active** — only debts with outstanding balance
- **Overdue** — only debts past their due date
- **Paid** — only fully repaid debts

### Debt Card

Each debt shows:
- **Contact name** — who the debt is with
- **Description** — what the debt was for
- **Status badge** — Active (blue), Overdue (red), or Paid (green)
- **Original amount** — the initial debt amount in original currency
- **Remaining amount** — how much is still owed
- **Progress bar** — visual indicator of repayment progress (percentage)
- **Due date** — when the debt is due (if set)

Tap a debt card to view the full expense or income details, where you can record repayments.

## Instalment Plans (BNPL)

A purchase you pay in parts — Klarna, PayPo, a store 0% plan — can be tracked as an **instalment plan**. The **Instalment plans** card sits on the Debts & Loans screen, under the summary cards.

1. Tap **Add plan** on the card (or **+** → **Instalment plan**)
2. Enter the merchant or name, the total amount, the currency and the number of payments
3. Choose how often you pay (every N months or weeks) and the date of the first payment
4. Optionally pick a category, then tap **Create plan**

Nothing is recorded when you create the plan. Each card row shows how many payments are paid, the next payment's amount and date, and what is left; the card header shows what falls due in the next 30 days.

Open a plan to see its full schedule. **Pay next instalment** marks the next payment paid and records it as an expense dated today, in the plan's category. **Cancel plan** skips the unpaid payments; expenses already recorded stay. Viewers of a shared account can see plans but not change them. Instalment payments get the same reminders as debts — 3 days before and the day after a due date — and tapping one opens the plan. On a computer, plans and the create form open in a dialog over the Debts screen.

**Fixing a mistake.** **Undo** on the latest paid payment makes it unpaid again and removes the expense it recorded; if you changed that expense since, you choose whether to keep it. **Edit plan** changes the name, the category and the dates and amounts of unpaid payments; the plan total follows the amounts, and paid payments stay locked. When you delete an expense that an instalment recorded, the app asks whether to reopen the payment; you can also reopen it later from the plan.

**Paying off early.** If you paid the remaining instalments in one transfer, open the plan and tap **Pay off the rest**. The amount starts at what is left; change it for a discount or a fee, check the date and tap **Record payoff**. One expense is recorded, all unpaid payments become paid and the plan closes, so its reminders stop. If an expense with that amount is already recorded (an imported transfer, for example), select it and tap **Link and close plan**, and nothing is recorded twice. **Undo** on the last payment of the payoff reopens all of them; a linked expense stays. Only the whole remainder can be paid off at once.

## Bank Loans and Mortgages

A mortgage, car loan or consumer loan from a bank has its own screen, **Loans and mortgages**, opened from the button on the Debts & Loans screen or from **All features**.

1. Tap **Add loan**
2. Enter the name, the amount borrowed, currency, yearly interest rate, term in months, the date the loan was paid out and the payment day
3. Optionally enter the **payment text in the bank**: expenses whose merchant or description contains it mark instalments as paid

The loan shows what is left to repay, the share of principal repaid, interest paid so far, the next payment, the payoff date and the full schedule. Enter an **extra payment each month** to see how much earlier the loan would end and how much interest you would save.

**When your rate changes**, open the loan and, under **Rate changes**, enter the new rate and the date it applies from, choose whether your bank keeps the term or the instalment, and tap **Rate changed**. Instalments up to that date stay as they were; the first one after it uses the new rate. The loan shows how the instalment or the payoff date changed. The rate on the loan form is the one the loan started with: if you already overwrote it with the new one, set the original back first.

**After you overpay**, open the loan and, under **Overpayments made**, enter the amount and date, choose **Shorten the term** or **Lower the instalment**, and tap **I overpaid**. The schedule is recalculated from that date, and each entry shows the interest and months it saved. If an expense with the same amount is found, you can link it; it will not mark an instalment as paid.

The schedule is an estimate for equal (annuity) instalments paid on time. If your bank's figures differ, use **Match the bank balance**: enter what your bank shows today and the rest of the schedule is recalculated. Loans need an internet connection. Adding a loan records no expense.

## Push Reminders

When a debt has a due date, the app sends automatic push notifications to keep you on track:

- **3 days before the due date** — an upcoming reminder: "Debt due in 3 days: John"
- **The day after the due date** — an overdue alert: "Debt overdue: John"
- **7 and 30 days after the due date** — if money is still outstanding, a repeat reminder. After the second one the app stops.

On the Debts screen, **Remind me later** on an overdue debt silences it for 3 days, a week or a month; on that day you get one reminder. **Turn off reminders** silences one debt until you turn them on again. While the away-mode pause is on, the 7 and 30 day repeats are skipped. Both settings need an internet connection.

Notifications are sent to the person who recorded the debt (the debt owner), not the counterparty.

To enable or disable these reminders, go to **Settings → Notifications & Integrations → Debt Reminders**.

## Dashboard Widget

The Debts & Loans widget is always visible on the Dashboard (when enabled in widget settings):

- **When you have debts:** shows "People owe you" and "You owe" totals, plus a **+** button to quickly navigate to the Debts & Loans screen
- **When you have no debts:** shows an empty state with an **Add debt** button to get started

Tap the widget to go directly to the Debts & Loans screen.

## Multi-Currency Support

Debts can be in any supported currency. The summary totals on the Dashboard and Debts screen are automatically converted to your base currency using live exchange rates. Individual debt cards always show amounts in the original currency.

## FAQ

- **Q: Can I lend money in one currency and receive repayment in another?**
  **A:** Repayments are recorded in the same currency as the original debt to ensure accurate tracking.

- **Q: Does lending money affect my budget?**
  **A:** Yes, lending is recorded as an expense and borrowing as income. They affect your wallet balance and budget tracking like any other transaction.

- **Q: Can I edit a debt after creating it?**
  **A:** Yes, tap the debt to view its details, then use the Edit button. You can change the description, contact name, and due date.

- **Q: What happens when a debt is fully repaid?**
  **A:** The status automatically changes to "Paid" and the progress bar shows 100%. The debt remains in your history for reference.

- **Q: How do I delete a debt?**
  **A:** Open the debt details and tap Delete. Note that this also deletes the underlying expense or income entry.

---

*See also: [Expenses & Income](./03-expenses-and-income.md) | [Wallet & Currency Exchange](./10-wallet-and-exchange.md)*
