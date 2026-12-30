# Expenses & Income

> View, add, and manage all your transactions. Switch between Expenses and Income tabs, with support for multiple currencies, categories, tags, projects, and expense splits.

## Transaction List

![Transaction list with expenses](../img/expenses-2.jpg)

The **Transactions** screen has two tabs at the top:
- **Expenses** — all your expenses, sorted by date (newest first)
- **Income** — all your income entries

Each transaction shows:
- Category icon
- Description (e.g., "Hosting", "Rent", "Kindergarten")
- Date
- Amount with currency, color-coded: red for expenses (e.g., **-3 750,00 zl**), green for income

Tap any transaction to view its full details.

### Quick Actions (Long Press)

Long-press any transaction in the list to open a quick action menu:
- **Edit** — open the transaction in edit mode
- **Duplicate** — create a new transaction pre-filled with the same data
- **Delete** — remove the transaction (with confirmation)

The header also shows the combined amount of the selected expenses in your display currency (prefixed with ≈ when some amounts were converted). Tap it to copy it. Split-bill receivables are left out, like in every spending total.

> **Note:** Duplicate and Delete are only available for account owners and editors.

### Bulk Actions

For expenses, the long-press menu also includes **Select multiple**. Tap it to turn on multi-select mode:
- Tap rows to check the ones you want, or use **Select all** to check everything
- The bottom bar lets you act on all selected expenses at once: **Set category**, **Add tag**, or **Delete**
- Tap **Cancel** to leave multi-select mode without making changes

Use the floating **+** button (bottom-right) to add a new transaction.

### Filters

On a phone, the **Filters** button to the left of the periods opens everything else you can filter by: category, merchant, payment method, **Unchecked only** and **Recurring only**. What is applied shows as chips above the list; tap a chip to remove it.

**Find the biggest purchases.** On a phone, open **Filters → Sorting** and pick **Largest first** or **Smallest first**; on a computer, click the **Amount** column heading. The whole period you are looking at is reordered, and each row keeps its date. Amounts in different currencies are compared by their value in your main currency.

### Saved views

When you have filters or a search active, tap **+ Save view**, name it and it appears as a chip above the list. Tap a chip to reapply it; long-press to rename or delete. Periods are saved relative ("this month"). The free plan keeps 5 views, Pro keeps unlimited. Views are stored on this device.

### Checking against your bank

Tap the circle on an expense to tick it as matched with your bank. The bar above the list shows how many are checked, **Unchecked only** hides the ticked ones, and the double-tick button ticks everything shown.

## Adding a New Expense (Manual)

![New expense form](../img/expense-3.jpg)

### Step-by-step

1. Tap the **+** button on the Transactions screen, or **Add Expense** from the Dashboard
2. If using the **+** button, select **Manual Entry** from the menu
3. Tap the currency symbol to change currency (USD, EUR, PLN, GBP, UAH, RUB, BYN)
4. Enter the **amount**
5. Enter a **Description** (e.g., "What was this expense for?")
6. Tap the **Date** — it's pre-filled with today; tap it to log the expense on an earlier day
7. Select a **Category** from the chips:
   - Food & Dining, Groceries, Transport, Shopping, Entertainment, Health & Fitness, Bills & Utilities, Education, Travel, Coffee & Drinks, Subscriptions, Clothing, Personal Care
   - Tap **All…** (first in the row) for the full list, search, and **New category**
8. Under **Concerns** choose whom or what the cost is for: a child, a pet, a car or a project — optional
9. Under **Add** open what else you need: **Paid by**, **Tags**, **Tip**, **Location**, **Consumption**, **Repeat**, **Split Expense** or **Lend money** — optional
10. Tap **Save Expense**

### Categories

The app provides 14 built-in expense categories. The selector shows only the categories you use most, with the current one first; tap **All…** to open the full list, search it, or create a custom category with **New category**. Each category has a unique color for easy identification in charts and lists.

Tap the category filter above the transaction list to filter by category. It works on both the Expenses and the Income tab:

- Pick a category to see only those transactions
- Pick **Uncategorized** to see everything still waiting to be sorted
- Pick **All** to clear the filter

The category filter combines with the period above it, so to find older entries that still have no category, set the period to **All** first.

### Suggest Categories for Uncategorized Expenses

When your account has expenses with no category — common after scanning a batch of receipts — a banner appears above the transaction list: **Expenses without a category: N**, with a **Suggest categories** button.

Tap it to open **Categorize expenses**. The app analyzes your uncategorized expenses (you'll see **Analyzing expenses…**) and groups them:

- ✚ **New category** — will be created only if you apply
- ● **Existing category** — one you already have
- **Couldn't determine** — anything the assistant wasn't confident about; pick a category by hand or leave it as is

For each group, you can:
- Tap the group's name to rename a new category before it's created
- Tap **▾** next to a group to retarget the whole group — to a different existing category, a different new-category name, or **+ Create new category**
- Tap **Choose** (or **▾**) next to any single expense to move just that one
- Uncheck a group to leave those expenses alone

Nothing is created or changed until you tap **Apply (N)** — shown as **Apply (N) · new categories: K** when new categories are part of the plan. Afterwards you'll see **Categorized: N · new categories: K**.

A few things worth knowing:
- AI-based suggestions are limited to a few passes per account per day. Once you use them up, a note explains that only rule-based suggestions are shown for the rest of the day — suggestions that come from a merchant you've already taught the app (by recategorizing it before) always keep working, with no daily limit.
- Encrypted expenses can't be read by the server for this feature and are skipped; you'll see how many, if any.
- If there's nothing left to suggest, you'll see **Nothing to suggest right now.**
- If loading fails, tap **Retry**.
- Viewers on a shared account don't see this banner — categorizing is a change only Editors and the Owner can make.

On the desktop (web) transactions screen, the same review opens as a dialog.

The same review is available from the Income tab too — tap **Suggest categories** there for uncategorized income entries.

### Tags

Tags help you organize expenses with custom labels:
- Search for existing tags using the search field
- Select from recent or popular tags
- AI may suggest relevant tags based on your description
- Tags appear as chips (e.g., **#tea**, **#beer**, **#supermarket**)

### Projects

Link expenses to projects for grouped tracking:
- Select an existing project (e.g., **Vacation**)
- Tap **Create Project** to make a new one without leaving the expense: it is chosen at once
- View project spending totals in the Projects section
- Change or remove the project later — open the expense, tap **Edit**, then pick a different project or tap **Clear**
- Add many past expenses at once: select them in the transaction list and choose **Set project**, or open the project and tap **Add expenses** to pick from expenses that are in no project
- Before anything is saved you see how much is being added and how many rows move from another project. The same picker offers **Remove from project**. This needs an internet connection

### Merchant

Track where you spent — the merchant (store or business):
- Auto-filled when you scan a receipt or import bank/Wise transactions
- Add or edit it manually on any expense; start typing to pick from merchants you've used before
- Shown on the expense and in the list; tap the merchant filter on the Expenses tab to see all spending at one merchant
- The merchant filter lets you pick **several merchants at once** (untap to remove one), and the Expenses tab shows the **total of what's currently filtered**, converted to your main currency
- Manage your merchants in **Settings → Merchants**: rename, merge duplicates into one, or remove a merchant
- When you scan a receipt or use voice, the merchant is matched to your existing ones so you don't get duplicates

### Split Expense

Divide a single expense across multiple categories:
1. Tap **Split Expense** on the expense form
2. Add categories with amounts or percentages
3. The total must equal the original expense amount
4. Tap **Confirm Split**

> **Tip:** Use **Suggest Split** to let AI recommend how to divide the expense.

### Recurring Expenses

Turn any expense into a series of expected payments — on the create form, or later on an expense you already saved:

1. Tap **Repeat**
2. Choose how often it repeats: **Weekly**, **Monthly**, or **Yearly**
3. Save — nothing is logged automatically. On the due date the app reminds you, and the payment shows up in **Bills this month** on the Analytics tab

When you pay, tap the reminder or **Record** next to the bill: the form opens with last time's amount, which you can change. The bill is also ticked off on its own when a payment with the same name arrives — typed by hand, captured from a bank notification or imported from a statement — whatever the amount. That suits bills that change every month, such as water, electricity or gas.

> **Tip:** You don't have to decide this when you first log the expense. Open any expense that isn't part of a series yet, tap **Edit**, turn on **Repeat**, pick a period, and save — the same toggle as on the create form.

An expense that's already part of a series shows a **Part of a recurring series** banner on its details screen instead of the toggle, with the period (e.g., "Repeats Monthly"). Tap **Stop Recurring** to end the series — past payments stay, only the reminders stop.

**A series with an end.** For a 12-month contract or fees that stop in June, set **Ends** under the period: **Never**, **On date**, or **After N** payments. No reminders or forecasts appear after that. The banner of an existing series shows how many payments are left and until when; tap **Change** to edit the end (this needs a connection). When the series finishes, you get one notification with the total recorded in it. Buying something in parts? Use an instalment plan instead.

Recurring expenses carry a repeat icon in the transactions list. To see only them, turn on **Recurring only** above the list (on a computer, also in the filter panel).

### Unfinished expenses

If you leave the new expense form before saving, what you typed is kept as a draft. A **Resume draft** row appears above the transaction list: tap it to carry on, or tap the cross to discard it. You can also long-press the add button. One draft is kept per account, on this device only, for 7 days. Signing out or switching accounts removes it. Saving the expense removes it too.

### Faster Ways to Add Expenses

Typing every expense by hand is the slowest way in. After you have added about ten expenses by hand, the app shows a one-time suggestion with faster options — each one opens its own screen:

- **Scan a receipt** — take a photo; the amount, shop and items are filled in
- **Say it** — speak the expense and it is written down for you
- **Telegram or WhatsApp** — send the bot a message, a voice note or a receipt photo
- **Import a bank statement** — bring in many transactions at once from a file
- **Bank notifications** (Android) — payment alerts from your bank app become expenses

The suggestion appears only once, and not at all if you already use one of these ways. Tap **Not now** to close it; every option stays available from its usual place in the app.

## Adding Income

### Step-by-step

1. Go to **Transactions** tab and switch to the **Income** tab
2. Tap the **+** button
3. Tap the currency symbol to select your currency
4. Enter the **amount**
5. Enter a **Description** (e.g., "What was this income for?")
6. Tap the **Date** — it's pre-filled with today; tap it to log the income on an earlier day
7. Select a **Category**: Salary, Freelance, Investments, Gifts, or Other Income
8. Add optional **Notes**
9. Tap **Save Income**

## Expense Details

Tap any expense to view its full details:

- **Description** and amount with currency
- **Date** of the expense
- **Category** with color indicator
- **Notes** (if added)
- **Added by** — shown in shared accounts; displays the name of the account member who created this entry
- **Sync Status** — pending, synced, conflict, or error
- **Source** — Manual Entry, Voice Input, Receipt Scan, Imported, or Auto-captured (bank push or bank import rows are marked so you can tell them apart) · **Shared group** marks your share of a group expense (see Shared groups), and **Linked to group** a payment that is left out of totals because your share is counted instead
- **Receipt Items** — individual items (for scanned receipts, or extracted later via **Extract items**) Adding, editing or deleting an item here changes the expense total by that item's price, so a fee you add is counted; **Extract items** never changes the total.
- **Receipt Image** — view, share, save to gallery, replace, or delete the receipt photo. PDF receipts show a document preview with tap-to-open. If no receipt is attached yet, tap **Attach Receipt** to add one — choose **Take Photo**, **Choose from Gallery**, or **Choose PDF**. Works for any expense, including ones added manually. If the receipt was attached after the expense was created, tap **Extract items** in the receipt card to re-run AI reading and pull its line items into the expense (with confirmation if items already exist; each run uses one AI request)

### Actions on expense details:
- **Edit** — modify the expense, including its **currency** (tap the currency chip next to the amount; the amount itself is not converted, only relabelled); if it isn't already part of a recurring series, you can also turn on **Repeat** here to start one
- **Copy** — create a duplicate
- **Delete** — remove the expense (with confirmation)
- **Move to another account** — for an expense recorded on the wrong account. If that shop is almost always recorded on another of your accounts, the app suggests it by itself — right after you save and on the expense screen: tap **Move**, or ✕ if it belongs where it is (the app then stops asking about that shop on this account)

### Editing an expense

Tap **Edit** to open the form. **Concerns** shows in one place whom or what the cost is for: a child, a pet, a car or a project. Tap a name to choose it; for a pet or a car the kind of cost opens below. Under **Add** you will find what this expense does not have yet: tags, location, consumption, repeat, documents. Nothing is stored until you tap **Save**, and **Cancel** undoes your changes. Documents are the exception: a file is uploaded as soon as you pick it. The pet, car and consumption need an internet connection; if they could not be saved, the app tells you and the form stays open.

## Income Details

Tap any income entry to view details:
- Description, date, category, notes
- **Added by** — in shared accounts, shows who created this income entry
- **Edit** — modify the income, including its **currency** (tap the currency chip next to the amount; the amount itself is not converted, only relabelled) — or delete the entry

## FAQ

- **Q: Can I add expenses in different currencies?**
  **A:** Yes! Tap the currency symbol on the expense form to switch between USD, EUR, PLN, GBP, UAH, RUB, and BYN. You can also change the currency of an expense you already saved — tap **Edit**, then tap the currency chip next to the amount. This only relabels the amount, it does not convert it.

- **Q: Can I change the currency of an income entry after saving it?**
  **A:** Yes — open the income entry, tap **Edit**, then tap the currency chip next to the amount and pick a new currency. Just like with expenses, this only relabels the amount; it does not convert it.

- **Q: How do I edit an existing expense?**
  **A:** Tap the expense in the list to open details, then tap **Edit**.

- **Q: What's the difference between categories and tags?**
  **A:** Each expense has one category (e.g., "Food & Dining") but can have multiple tags (e.g., #lunch, #work). Categories are used for budgets and charts; tags provide additional filtering flexibility.

- **Q: Why does the Transactions tab open instantly, even with no internet?**
  **A:** The app stores your transactions locally on your device. When you open the tab, the list is shown immediately from this local copy, and any new changes from the server are loaded in the background. If the list is empty on first launch, you'll see a brief loading spinner while the device fetches your data.

### Calculate in the amount field

In the amount field you can type a small sum, for example `12.50+3.20*2`. Use `+ − × ÷` and brackets; `,` or `.` both work as a decimal separator. The result appears under the field and that number is saved. If the sum is not valid, Save stays disabled.

### Local currency suggestion

When you add an expense abroad and location access is already allowed, a small chip offers the local currency (for example "In Czechia? Use CZK"). Tap it to switch; it is remembered for 14 days. Tap the cross to stop suggestions for that country. The app never asks for location just for this.

---

*See also: [Voice Input & Receipt Scanning](./04-voice-and-receipt.md) | [Budgets](./05-budgets.md)*

### Repeat a past expense

Open an expense and tap the **Repeat** icon to create a copy dated today (amount, category, merchant, tags). It opens for a quick edit. Receipts, items and splits are not copied.

## Exporting receipts as a ZIP

In the **Receipts** screen, set your filters (period, store, category, amount) and tap **Export ZIP**. You get one file with the receipt images and PDFs plus an `index.csv` listing date, store, amount, category and file name — handy for your accountant or a refund claim. Up to 100 receipts (100 MB) per export; narrow the filters for the rest. End-to-end encrypted receipts are not included.

### Payslips and invoices

At the top of the **Receipts** screen, switch to **Income** to see every file attached to your incomes, with its description, date and amount. Tap a row to open the income, or the download button to get the file. Search, the period and the amount range work here too, and **Last year** picks the whole previous calendar year for your tax return. **Export ZIP** packs these files with an `income-index.csv`. To hand over everything at once, stay on **Expenses**, tick **Also add my income documents** and export: income files are picked by period only and go into an `income` folder. In a shared account you only see files on incomes you added.

### Unusual amount check

If an amount is at least ten times what you usually spend in that category, the app asks "Did you mean 12.50?" once when you save. Use the suggestion or keep what you typed. Turn it off in Settings → Data.

### Attaching documents to an expense

Open an expense and tap **Add document** in the **Documents** card to attach an invoice PDF or a warranty photo (up to 3 files, 5 MB each). Tap a file to open or share it, or the bin to remove it. Photos are shrunk before upload. Editors and owners can add files; encrypted expenses cannot hold documents.

### Attaching a payslip or invoice to an income

Open an income and tap **Add document** in the **Documents** card to attach a payslip or the invoice you issued (PDF or photo, up to 3 files, 5 MB each), so it is there at tax time. In a shared account only the member who added the income can see its files, not even the account owner. An income with a file shows a paperclip in the list. You need a connection; encrypted incomes cannot hold documents. The files are part of **Export all my data** when receipts are included.

## Recording a tip

When you pay at a restaurant, enter the bill as the amount, then fill the optional **Tip** field or tap 5%, 10%, 15% or 20%. The saved total is the bill plus the tip, and the tip is kept separately: it shows on the expense and as a **Tips** row in Analytics, so you can see what you really pay for food versus what you leave on top.

## Recording how you paid

Under **Add**, tap **Paid by** and pick **Cash**, **Card**, **Transfer** or **Other**; for a card you can type its name (for example Visa 1234). Tap the chosen chip again to clear it. The method shows on the expense, and Analytics gets a **By payment method** row once at least one expense is tagged.

**Filled in for you.** A scanned receipt fills **Paid by** from what it prints (cash, card, BLIK) and, when the terminal slip shows a masked card number, the card (for example •1234); check it before saving. A bank-statement import and an auto-captured bank notification tag card payments as **Card** and transfers and BLIK as **Transfer**. Cash withdrawals and anything unclear stay blank, and a method you picked yourself is never replaced.

**Find what you paid one way.** Once something is tagged, the transaction list has a **Paid by** filter: a method, one card (recognised by its last four digits) or **Not specified**. It also says how many expenses of the same period have no method, because they are not in the total. In Analytics, tap a row of **By payment method** to open that list (not while a single currency is selected). You can also ask the AI chat, for example "how much did I pay in cash in November?".

If a transaction is in a currency other than your main one, a small grey line under the amount shows roughly what it is in your main currency (for example `≈ 54.10 PLN`), at today's exchange rate. It is hidden when the rate is unknown, and masked in privacy mode.

**Share a transaction.** On an expense, tap the share icon to send a short text with the merchant, date, amount and receipt items. Category and note stay hidden unless you switch them on; the account name and balances are never included. Not available for end-to-end encrypted expenses.
