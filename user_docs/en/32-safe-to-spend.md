# Planning ahead — Safe to Spend, Affordability & Auto-Capture

> Three tools that work together to help you spend confidently: a live daily budget number, an "can I afford this?" chat question, and automatic expense capture from bank notifications (Android only).

## Safe to Spend today

The home screen hero shows a **Safe to Spend** number — the amount you can spend today and still cover all your known obligations before the end of the month.

### What it includes

The number is calculated from:
- **Wallet balance** — your current balances across all currencies, converted to your display currency.
- **Upcoming subscriptions** — active subscriptions renewing before the end of the month (from Subscription Manager).
- **Upcoming recurring expenses** — expenses on a weekly, monthly, or yearly repeat schedule due before the end of the month.
- **Goal contributions** — the daily amount needed to keep your savings goals on track.
- **Expected income** — if the app detects a regular monthly income (same amount, ~30-day gap, at least twice in the last 90 days), it adds that as expected income and uses the next payday as the horizon instead of month end.

If your account has a **Financial Month** (for example, starting on payday, the 10th), "the end of the month" means the end of that period — the 9th — not the calendar month end.

If you have never set your wallet balance (no starting balance and no balance correction), the wallet only knows what you recorded, counted from zero. Safe to Spend and the **Next 30 days** forecast then say so and offer **Set balance** — enter what you actually hold and both figures start from real money. The home screen marks the figure itself with **From zero · balance not set**, so you see it without opening the breakdown.

### Formula

```
Safe to Spend = (Wallet balance + Expected income − Obligations) ÷ Days remaining
```

The result is clamped to zero — you'll never see a negative number. If projected obligations exceed your balance, the number shows 0 with an explanatory note.

### Breakdown sheet

Tap the number to open a breakdown sheet that shows each component: wallet balance, expected income, upcoming subscriptions, recurring expenses, and goal contributions. All amounts are in your display currency; a note appears if any conversion used an approximate rate.

### Widget

Safe to Spend is available as a home screen widget. You can show or hide it in **Settings → Widgets**.

## Can I afford this? (Affordability Oracle)

Ask the AI chat any question like "Can I afford a 200 € flight?" or "Can I buy a new laptop for 3500 zł?". The chat uses the same Safe to Spend engine to give a deterministic yes or no answer — the AI only narrates the verdict, it never guesses.

Possible answers:
- **Yes** — the amount is within today's safe-to-spend budget.
- **Yes, but tight** — it fits within your available balance but uses most of it.
- **No** — it exceeds your available funds.
- **Yes, but delays a goal** — affordable, but your savings goal "X" slips by approximately N days.
- **Wait until payday** — affordable after your next expected income arrives (the suggested date is shown).

## Wishlist with a waiting period

Want something but not sure? Put it on the **Wishlist** and give yourself time before buying. Open it from the **Analytics** tab, in the row of tools next to the Scenario Simulator.

1. Tap **Add a wish**, enter what you want, its price and currency.
2. Choose a wait: **24 hours**, **7 days**, **30 days**, or **Custom** (1–365 days), then tap **Start the wait**.
3. While it waits, the item shows the time left and a neutral note from the Safe to Spend engine — for example "Fits within today's safe-to-spend amount" or "More than what is left this month". The note informs; the decision stays yours.
4. When the wait is over you get a notification, and the item moves to **Ready to decide**. Tap **Buy** to open the usual expense form already filled in (nothing is recorded until you save it), or **Drop** if you no longer want it.

**Saved by waiting** adds up the prices of the things you dropped, separately for each currency. It is an estimate — you might never have bought them — not money that was actually moved anywhere. **Delete** removes a wish without counting it.

The wishlist is personal: in a shared account the other members do not see your wishes. Viewers cannot add or change wishes.

## Android auto-capture

On Android, the app can automatically create an expense from your bank's push notifications — so you never miss a transaction even when you're away from the app.

### How to enable it

1. Go to **Settings → Import transactions → Auto-capture (Android)**.
2. Read the privacy note and tap **Enable**.
3. The app opens the system Notification Access settings. Find **AI Budget Assistant** in the list and toggle it on.
4. Return to the app — the status shows **Permission granted**.

### Privacy

Notification text is parsed **on your device only**. The merchant name, amount, and currency are extracted locally; only the resulting expense is synced to the server — the raw notification text is never sent anywhere.

### Supported banks (Europe)

The auto-capture works with notifications from major retail banks across Europe. Supported countries include Poland (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Crédit Agricole, Nest Bank), Germany/Austria (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), France (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), Spain (BBVA, Santander, CaixaBank, Bankinter), Netherlands (ING, Rabobank, ABN AMRO, bunq), Ukraine (PrivatBank, monobank, Oschadbank), and Russia (Sberbank, Tinkoff, Alfa-Bank). The cross-border neobanks Revolut and N26 are also supported. The complete list of supported apps is shown on the Auto-capture screen.

**Note on merchant categories:** for banks outside Poland, the app may not automatically suggest a category. The expense will be recorded without a category and you can correct it manually — the app learns from your corrections and applies them automatically in the future.

### Deduplication and cross-source reconciliation

If a notification is delivered more than once, or if you also import the same transaction from a bank CSV, the app deduplicates automatically. Each captured notification gets a unique fingerprint; duplicates are silently discarded.

The app also reconciles captured notifications with expenses added through other paths:

- **Same currency:** if you later record the same payment manually or via a bot, the app automatically keeps the richer record and removes the notification stub. No action needed.
- **Receipt scan:** if you scan the receipt for a payment the app already captured from a bank notification (same amount, within a day), you get a merge suggestion in your alerts feed — even when the bank and the receipt name the shop differently ("ZABKA Z5712" vs "Żabka"). Tap it to merge: the receipt's items and photo move onto the kept record.
- **Notification after the receipt:** if the bank notification arrives after you saved the purchase, and the shop, amount and currency are the same (within a day), the app folds the notification into your record by itself. A second real purchase of the same amount stays. If the shop is named differently, you get a merge suggestion instead.
- **Different currency:** occasionally the same purchase appears in two currencies — for example, a card charged in euros while the bank notification shows the amount in złoty. The app cannot merge these automatically (the amounts differ), so it shows a suggestion in your alerts feed. Tap the alert to open the merge screen, choose which record to keep, and confirm. You can also merge directly from the import preview screen if you see a "May already exist in another currency" flag on a row.

### Reviewing captures

The app tells you about every payment it records. While it is open, a message **Payment recorded** appears at the bottom; when it is in the background, you get a silent notification (if notifications are allowed for the app, otherwise the message waits until you open it). Tap it to open the expense and check or correct the amount, merchant and category.

### Android only

Auto-capture is an Android feature. On iOS and web, this section does not appear. An alternative for iOS is to scan a receipt photo through the existing receipt capture feature.
