# Importing transactions from your bank

> Import transactions from a CSV, XLSX or PDF statement of your bank. Supports mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, German banks (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26), and any other bank via the universal column mapper.

## Supported banks

- **mBank** — CSV export
- **PKO BP** — CSV export
- **Erste Bank** — PDF statement
- **Alior Bank** — PDF statement
- **Revolut** — Excel (or CSV) export
- **Wise** — CSV export (multi-currency, FX conversions detected automatically)
- **German banks** — CSV export from Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. These rows appear in the list when the app is in German; **Detect automatically** recognises the files in any language. Pending (not yet booked) transactions are skipped, so they are not imported twice once booked
- **PrivatBank** — the XLSX statement from Privat24. PrivatBank appears in the list when the app is in Ukrainian or Russian; **Detect automatically** recognises the file in any language. Amounts are imported in the card currency; a purchase in another currency keeps its original amount in the description. An old-style .xls file has to be re-saved as XLSX first
- **monobank** — the CSV statement from the monobank app, with Ukrainian or English headers. It appears in the list when the app is in Ukrainian or Russian; **Detect automatically** recognises the file in any language. Amounts are imported in the card currency; a purchase in another currency keeps its original amount in the description. Categories are suggested from the merchant code (MCC). Money moved into or out of a jar is shown **unticked**. Cashback and commission columns do not create separate transactions
- **Nubank** — CSV export of the account statement or of the credit card bill (both layouts). Instalments stay visible in the description (“Parcela 2/10”)
- **OFX** — the OFX file offered by Itaú, Inter, Bradesco, Nubank and many other banks, for accounts and cards. A card bill payment in an account statement, and money moved into or out of savings, are shown **unticked** so the same spending isn't counted twice. Tick the bill payment if you don't import the card bill itself. The Brazilian rows are listed when the app is in Portuguese (Brazil); **Detect automatically** recognises the files in any language
- **Other** — any bank, via the universal column mapper (CSV)
- **Spreadsheets** — XLSX statements work too; the app reads the first sheet

More banks are added over time. If yours isn't listed yet, use **Other** and map the columns yourself.

## How to import

1. Go to **Settings → Import transactions**
2. Pick your bank from the list (or **Other (custom CSV)** if it isn't listed)
3. Select the file you exported from your bank
4. The app shows a preview — each row is marked as an expense, income, or currency exchange
5. Uncheck any rows you don't want, then tap **Import**

The app skips rows that already exist in your account by matching on date, amount, and currency — importing the same file twice won't create duplicates. Matched rows are unchecked by default; re-check one if it's genuinely a separate transaction.

**Straight from your bank app (Android):** export the statement, tap **Share** and choose **AI Budget** — the preview opens at once, with no need to save the file first. CSV, XLSX and OFX files up to 5 MB, one statement at a time. After sharing a PDF, choose **Bank statement**. Nothing is imported until you confirm the preview.

## Which account each entry goes to

If you keep money in several accounts, the preview suggests where each row belongs: a shop whose last purchases you recorded in **House** is suggested for **House**, with the category you use for it there. A shop you use in several accounts, or a new one, stays in the current account.

Tap the account and category on a row to change them, for that row or for all rows of the same payee. The card above the list shows how many entries go to each account; **Keep everything in…** puts them all back into the current one. Entries in a shared account are visible to its members, so check the card before importing.

Only accounts where you can add records are offered; trips, investment accounts and other encrypted accounts are not. A row an account already has is not imported into it again. Undoing the import removes its entries from every account it went to.

## Entries the statement confirms

If you log expenses by hand, the preview shows how many of them this statement confirms. With **Mark them and the imported rows as checked** on (the default), importing ticks those entries and the new ones, even when there is nothing new to add. Cash entries are never ticked. Switch it off to leave everything unticked.

After the import, **Show unchecked** opens your transactions for the statement's dates with only the unticked, non-cash expenses: things the bank does not show, double entries or wrong amounts. Undoing an import removes the imported rows but leaves the ticks on your own entries.

## Where to find your bank's export

- **mBank**: Web banking → Historia operacji → Eksport → CSV
- **PKO BP**: iPKO → Historia operacji → Eksportuj → CSV
- **Erste Bank**: bankowość internetowa → Wyciągi → pobierz wyciąg (PDF)
- **Alior Bank**: Alior Online → Wyciągi → pobierz wyciąg (PDF)
- **Revolut**: Revolut app → Home → Accounts → choose the currency → More (...) → Statement → choose the period and the **Excel** document type → Generate
- **Wise**: wise.com → Transactions → Statements and Reports → choose date range → CSV → choose currency/balance → Download

> **Wise tip:** Wise generates one CSV per currency balance. Import each currency separately. Up to 469 days per export.

## Wise — currency conversions and fees

When you convert currencies inside Wise (e.g. 100 USD → EUR), Wise creates two rows. The app detects these pairs automatically and creates a single **Currency Exchange** record (visible under Wallet → Exchanges) instead of two unrelated transactions.

Wise also reports fees in a separate `Total fees` column — the app folds the fee into the expense amount so the total matches what actually left your balance.

## What's imported

Each row becomes an Expense, an Income, or a Currency Exchange. Categories are suggested automatically for popular merchants — you can change them later. Every imported row is tagged with its source bank and a unique ID so re-importing the same file is always safe.

**Tidier merchant names.** Well-known store chains are recognised automatically, so a statement line like `BIEDRONKA 1234 WARSZAWA` is saved simply as **Biedronka**. This keeps one shop as a single merchant in your analytics instead of dozens of separate store entries.

## "Other" — universal CSV mapper

If your bank isn't in the list, pick **Other (custom CSV)**. The app shows a preview of your file and asks you to point at which column holds the date, amount, and description. Save this mapping with a name and the next CSV with the same column layout is imported automatically.

## When nothing recognises your statement

If none of the banks above fit and the file isn't a simple column layout the app can guess on its own, it can ask an AI model to work out the columns for you — which one is the date, which is the amount, and so on.

**Before anything is sent, you're asked once.** The first time this happens for an account, you'll see a screen explaining what leaves your device: for a CSV or spreadsheet, only the header row plus up to 10 sample rows — never the whole file. For a PDF statement, it's the first 20 lines of extracted text. You decide once per account; after that, the app remembers your choice.

- **Accept**, and the file is re-read with the columns the model worked out.
- **Decline**, and you go straight to the manual mapper described above. Declining happens before anything is analysed, so there's nothing to pre-fill yet — you map the columns the same way as for any other unsupported bank.

**The result is shown, not assumed.** When the AI matching succeeds, the preview shows a row of chips above your transactions — something like `Date → Data operacji`, `Amount → Kwota` — along with its guess at which bank this is. This is a best guess, not a certainty: tap the row any time to open the mapper and correct a column it got wrong.

**A few things are flagged for you to check, not silently assumed:**
- If the file has no currency column at all, every row is read in your own account currency, and a notice tells you so — tap it to change the currency before importing, and the change applies to the whole file.
- Reading numbers out of a PDF is harder to double-check than a CSV, so the app tries to confirm that what it found adds up to the statement's closing balance. When it can't confirm that, you'll see a notice asking you to review the list. This isn't an error — it's simply the normal case whenever a statement doesn't print a running balance to check against, or when the check doesn't line up.

**PDF statements need a Pro plan.** Reading a PDF with AI takes more processing than a CSV, so it's a Pro feature — a free account sees an upgrade screen there instead of a failure message.

Banks already listed above (mBank, PKO BP, Erste, Alior, Revolut, Wise) are unaffected by any of this — they import exactly as described earlier on this page.

## Password-protected PDFs

If your bank or provider locks its PDF files, the app asks for the password when you open the file. This works for statements here, for receipt and invoice scans, and for files shared from another app. The password is sent to our server only to open that file: it is not saved and not shared with the AI service. A receipt you keep with an expense stays the original, locked file, so viewing it outside the app asks for the password again. The chat bots and e-mail forwarding cannot ask for a password — remove the protection first, or upload the file in the app.

## Transfers between your own accounts

When you move money from one of your accounts to another (say, from your current account to savings) and import both statements, the same money would otherwise show up twice — as an expense in one account and an income in the other.

When you import the second statement, the preview shows a **"Looks like transfers between your accounts"** section. Each card shows the amount, the row from this statement and the matching transaction already imported into your other account, plus how sure the match is.

- **Strong match** cards (same day, or a description like "own transfer") are accepted by default; **Possible match** cards wait for you.
- Tap **Accept** to save the pair as one transfer, or **Ignore** to import the row as usual.
- Accepted rows are marked **Will be saved as a transfer** in the list and are not counted as expenses or incomes.

After the import, the transfer appears under **Wallet → Transfers** and the matching transaction in the other account is replaced by it. Only same-currency amounts are matched. **Undo** on that import restores everything as it was.

## Past imports & Undo

The **Past imports** section at the bottom of **Settings → Import transactions** shows the last 20 imports — source, date, and row count.

To undo a recent import, tap the **undo arrow** (↩) on the right. All transactions from that import are removed and the dedup lock is cleared so you can re-import the same file cleanly.

- Undo is available within **30 days** of the original import.
- Imports older than 30 days don't show the undo button.

## Don't see your bank?

At the bottom of **Settings → Import transactions** there's a **"Don't see your bank?"** card. Tap it, enter the bank name, and attach an example statement. Your request goes straight to our team.

## Encoding

For CSV files the app auto-detects UTF-8 and Windows-1250 (common for Polish bank exports). PDF statements are read directly — no encoding choice needed.

## Moving from another app?

Under **Settings → Import transactions** there's a separate **"Moving from another app?"** card with Monefy, Wallet by BudgetBakers and Money Manager / 1Money.

Export your history from the old app, pick the matching row here, and your transactions come across — **together with your categories**. A category you had there that doesn't exist here yet is created for you, so your history arrives organised rather than as one undifferentiated pile.

Transfers between your own accounts in the old app are skipped: they aren't spending, and importing them would double-count.

Your app isn't on the list? Use **Auto-detect** at the top — unknown export formats are analysed automatically and usually import fine anyway.

---

*See also: [Expenses & Income](./03-expenses-and-income.md) | [Wallet & Exchange](./10-wallet-and-exchange.md) | [Settings](./11-settings.md)*

## The report after an import

When an import brings in a real stretch of history (ten expenses or more), the app opens a short report instead of a plain "done" message:

- **Average spent per month** and the period the statement covers.
- **Where your money went** — your top categories, with amounts and shares.
- **Subscriptions found** — charges of the same amount from the same payee at a regular monthly or weekly interval that you don't track yet.
- **Suggested monthly budgets** — for your biggest categories that have no budget yet, from your average monthly spend rounded up.
- **Possible duplicates** — the same payee and amount a day apart. Often these are two real purchases, so they are only shown, never removed — worth a quick check with your bank.
- **Where you spend the most** — your biggest merchants.

Everything suggested starts ticked. Tap **Set up selected** to create those budgets and track those subscriptions in one go, untick anything you don't want first, or tap **Not now**. Nothing is created until you tap. Amounts are shown in your display currency.
