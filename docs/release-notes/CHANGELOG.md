# Release Notes — AI Budget Assistant

Consolidated notes for every release, newest first. The version is `versionName` in
`apps/mobile/android/app/build.gradle` (source of truth for Google Play) and `version`
in `apps/mobile/app.json`. Russian translation: [`CHANGELOG.ru.md`](./CHANGELOG.ru.md).
Detailed per-feature notes for individual dates live alongside in `docs/release-notes/`
(e.g. `2026-04-16.md`).

---

## 1.66.3 - 2027-01-02

**Language**

- **Words after numbers have the right form in Polish, Ukrainian, Russian and Belarusian.** Android knew only two of the
  forms these languages need, and the web app could show an English phrase on a Polish screen. On the web, Ukrainian
  no longer follows the language of the browser (ABA-1131).

**Loading**

- **Screens no longer say "nothing here" or show 0 before the data is in.** They show placeholders, and a message with a
  retry when loading failed: transactions, analytics, expense, income and budget details, goals, subscriptions and the
  shopping list. Mostly visible in the web app, because the phone app keeps its own copy of the transactions (ABA-1132).
- On the web, the home screen in the phone layout shows dashes instead of zeros until the transactions are known, and
  the emergency fund card waits for the expenses (ABA-1132).

**Interface**

- Buttons in the tab headers, the home header and the desktop top bar have a larger touch area and a label for screen
  readers. The header icons in savings goals and debts are visible again on a phone (ABA-1128).
- A new user's home screen starts with the budget and income and expenses. Existing users keep their order (ABA-1128).
- On narrow phones the shopping list name is no longer cut to one letter, and subscription names no longer break inside
  a word. The months of the emergency fund use the decimal separator of the language (ABA-1131).

**Under the hood**

- A lint rule against new one-off buttons and spinners, and a command that pictures 12 screens in two languages and
  lists what changed (ABA-1128).

## 1.66.2 - 2026-12-31

**Signing in**

- **After signing in on a phone the account is open at once**, with its categories and edit rights. Before, the app had
  no current account until it was restarted, and it forgot which account was used last (ABA-1130).

**Bank notifications (Android)**

- After a saved expense the app offers, once, to record card payments from bank notifications. The text is read only on
  the phone (ABA-1127).
- **Every recorded payment is confirmed**: a message in the open app or a silent notification in the background. A tap
  opens the expense (ABA-1127).
- Automatic recording turns on by itself after the permission is given in the system settings, and a bank notification
  no longer opens Google's location window (ABA-1127).

**Receipts**

- The first saved receipt ends on a screen that shows the products, the discounts and the category, with a button to
  scan another one. It appears once, on the phone and on the web (ABA-1126).

**Shared budget**

- **The free plan allows two people in one account**, the owner included. The limit is also checked when an invitation is
  accepted (ABA-1125).
- The first-week list has an optional line for inviting a partner (ABA-1125).

**Recurring payments**

- **Payments due on the 29th, 30th or 31st keep their day.** In a shorter month they fall on its last day and then return
  to their own; before, one short month moved them for good (ABA-1129).

## 1.66.1 - 2026-12-31

**Plans**

- The phone app shows what each plan includes and says in words where a plan is changed. Prices, payment and
  subscription management are on the website only (ABA-1123).
- **After a payment the browser returns to the plans screen**, which shows the new plan. Before, it was sent to an
  address that opens nothing on a computer (ABA-1123).
- **A second subscription is refused while one is running, a trial included.** Before, Business could be bought during
  a Pro trial, next to the Pro subscription (ABA-1123).
- Opened without signing in, the plans screen asks to sign in and comes back after it (ABA-1123).

## 1.66.0 - 2026-12-31

**Expenses**

- **Tags on a saved expense**: open the expense, edit it and set, add or remove tags. Before, tags could be chosen only
  when the expense was created (ABA-1118).
- A project is created in a dialog over the expense, and the new project is selected at once. The same dialog is in
  Settings → Projects (ABA-1118).

**Bank notifications and receipts**

- **A receipt and the bank notification of the same purchase no longer make two expenses** when the notification comes
  second and the shop, amount and currency are the same. A second real purchase of the same amount stays, and a shop
  named differently still gives a merge suggestion (ABA-1119).

**Speed**

- The app asks the server for the same data once at start: 38-39 requests on the web instead of 50 (ABA-1116).
- The web app downloads 1.5 MB instead of 2.05 MB on the first visit (ABA-1120).

**Under the hood**

- The API keeps answering during an update, and a new version that does not start never replaces the running one
  (ABA-1117, ABA-1122).
- Slow database queries are recorded (ABA-1121).

## 1.65.0 - 2026-12-30

**Sync**

- **Changes made offline are no longer lost.** An entry the server refused stays on the device and is marked, and
  loading data no longer overwrites changes that have not been sent (ABA-1102).
- An expense created offline is sent with its category split and the members' shares. On the web, tags, the project
  and the receipt are kept too, and a deletion made offline stays deleted (ABA-1107).
- Changing many entries at once no longer overwrites a later change from another device (ABA-1115).

**Reliability**

- A request that gets no answer ends instead of loading forever, and a server error no longer signs you out (ABA-1108).
- A read that failed for a moment is repeated once, so a card does not stay empty (ABA-1113).
- One broken dashboard card no longer takes down the whole screen (ABA-1109).

**Getting started**

- **Shorter sign-up**: Google comes first, the password is typed once, the referral code opens from a link (ABA-1114).
- The currency is suggested from where you are (ABA-1104).
- The app asks about notifications after you save an expense, and says what it will send (ABA-1114).

**Plans**

- The plans and the pricing page show the real yearly discount and only what Pro and Business really add
  (ABA-1103, ABA-1106).
- A message appears when the payment page cannot be opened (ABA-1103).

**Web and accessibility**

- **The web app shows a start screen at once** instead of a blank page and loads lighter fonts (ABA-1112).
- Buttons that show only an icon have names for screen readers; the dashboard and the transaction table redraw
  less (ABA-1111).

**Under the hood**

- Daily server tasks start at different minutes, and live admin statistics run only while someone watches (ABA-1110).
- The payment steps and unconfirmed sign-ups are measured (ABA-1105).

## 1.64.0 - 2026-12-30

**Shopping list**

- **A link and a photo for an item**: add the shop page or a picture; a thumbnail shows in the list and a tap
  opens it large. Works offline and is visible on the shared list link (ABA-1100).

**AI assistants (MCP) and public API**

- **Create a shopping list** and pass a link and a photo address for its items (ABA-1100).
- An assistant connected to several accounts can now see which accounts there are and choose one (ABA-1101).

**Sync and encryption**

- **Expenses and incomes waiting to sync are sent for every account**, planned expenses included; the message
  no longer blames the connection (ABA-1095).
- The recovery key restores access to an encrypted account, and nothing readable is sent while the device is
  locked (ABA-1094).

**Money**

- Totals of projects, debts, investments and reports convert currencies instead of adding them together;
  planned expenses no longer count as spent; split amounts always add up (ABA-1094).

**Appearance**

- **The text size setting works on phones** (ABA-1097).
- The Alerts screen has readable tabs with unread counts (ABA-1096).
- Long rows in Settings wrap, and the last card is no longer hidden under the navigation bar (ABA-1098).
- On a computer the transaction filters take one row (ABA-1099).

**Documentation**

- The technical docs were checked section by section against the code and brought up to date
  (ABA-1092, ABA-1093).

## 1.63.0 - 2026-12-29

**Household bills**

- **Read a utility bill from a document**: attach a PDF or a photo and the app finds the consumption, the
  period and the charges. You can ask the AI chat about your bills (ABA-1083).
- **Advance-payment plans**: enter the supplier's yearly schedule or read it from a document; reminders come
  before each payment and the payments count in the budget (ABA-1085).
- **Send bills to the Telegram bot**: it reads bills and payment schedules, notices a bill that is already
  recorded, and plans an unpaid bill instead of adding it as an expense (ABA-1086, ABA-1087, ABA-1088).
- **Bills by service**: what gas, electricity, rent, phone and the rest cost over 12 months, on the Utilities
  screen and in Analytics. The service is recognised from the supplier or description; open a service to see
  its bills and correct one with a tap (ABA-1089, ABA-1091).
- **One payment, one row**: an expense you already recorded can be linked to its plan, and a bill that is both
  a plan and a repeating expense is no longer shown twice (ABA-1089, ABA-1090).

**Expense form**

- **Adding and editing an expense use the same blocks**: child, pet, car and project are in one place, and
  everything optional sits in an "Add" row (ABA-1081, ABA-1082).
- A clearer block for repeating expenses in the expense details (ABA-1084).

**Website and store**

- Corrected description of the connection to AI assistants, with a page of its own, and two extended bank
  articles (ABA-1078).
- A rewritten German Google Play listing and German articles (ABA-1079); definitions of terms in three Polish
  articles (ABA-1080).

## 1.62.0 - 2026-12-28

**Receipts**

- **Save a receipt without a connection and read it later**: the photo waits in "Receipts waiting" and
  is read when you tap it (ABA-1065).
- **Fewer double entries**: a scanned receipt can be merged with a purchase you typed in or saved from an
  order screenshot, even when the shop names differ. It works in the app, on the web and in the Telegram,
  WhatsApp and Slack bots (ABA-1073, ABA-1074).

**Budgets, transactions and projects**

- **Change a budget limit for one period only**, for example for a holiday month; the usual limit stays
  (ABA-1066).
- **Sort transactions by amount** to see the biggest purchases first (ABA-1069).
- **Repeating expenses can end** on a date or after a number of payments (ABA-1068).
- **Add many past expenses to a project at once** (ABA-1067).

**Accounts**

- **"This was a transfer"**: turn a recorded expense or income into a transfer between your accounts, with
  undo (ABA-1070).
- **Hand a shared account over to another member**, who has to accept it (ABA-1060).
- **Archive a sold car or a past pet**: reminders stop, the costs stay (ABA-1059).

**Improvements and fixes**

- Tag and project changes made offline are no longer lost (ABA-1071).
- One odd purchase no longer changes the usual category of a shop (ABA-1058).
- On the web, a budget page opened directly shows the real spending instead of zeros (ABA-1072).
- A PDF receipt that the chat app labels as an image is read by the bots (ABA-1075).
- End-to-end encrypted accounts: budgets, categories, tags, projects and wallets save again, and
  encrypted text fields are no longer also sent in readable form (ABA-1063, ABA-1064).
- Under the hood: one engine for vehicle and pet category rules, stricter checks of AI requests, a
  simpler receipt reader, updated e-mail receipt libraries and a clearer weekly report for the team
  (ABA-1057, ABA-1061, ABA-1062, ABA-1076, ABA-1077).

## 1.61.0 - 2026-12-27

**A tidier phone screen**

- **More transactions on the screen**: everything you can filter by except the period moved behind one
  **Filters** button; what is applied shows as chips you can remove with a tap (ABA-1056).
- **The account menu shows the accounts again** instead of a wall of currencies (ABA-1056).
- **Two rows of categories** in the expense and income forms (ABA-1056).
- A compact total in Analytics and evenly sized buttons in the expense details (ABA-1056).

**Improvements and fixes**

- **"Nothing found" with a "Clear filters" button** when filters or a search leave the list empty, on
  the phone and on desktop (ABA-1056).
- A fill-up can be saved without the odometer reading (ABA-1055).
- In the browser, form fields no longer stick out of their card (ABA-1056).

## 1.60.0 - 2026-12-26

**Bank statements and files**

- **Share a statement straight from the bank app** (Android): a CSV, XLSX or OFX file opens the
  import preview at once (ABA-1054).
- **Password-protected PDFs**: the app asks for the password of a locked statement, receipt or
  invoice and does not save it (ABA-1053).
- **Drag and drop on the desktop web app**: drop a statement, receipt or invoice on the Transactions
  screen, or a document on an open transaction (ABA-1050).
- **Attach a shared PDF or photo to a transaction you already have**, expense or income (ABA-1048).
- **Income documents in the receipt vault**: payslips and invoices have their own list and can be
  downloaded as a ZIP for the tax year (ABA-1045).

**Accounts and security**

- **Archive an account** you no longer use: it becomes read-only and leaves the pickers, its history
  stays, and it can be brought back at any time (ABA-1049).
- **Change the password from Settings**; your other devices are signed out (ABA-1047).

**Instalments and notifications**

- **Pay off the rest of an instalment plan** in one go, as one expense or linked to one already
  recorded (ABA-1051).
- **Notification history**: the bell keeps the alerts of the last 60 days, on the web too (ABA-1052).

**Improvements and fixes**

- When a receipt cannot be read, the photo or PDF stays attached while you type the expense in
  (ABA-1046).
- The chat confirmation card is in your language, with a readable date (ABA-784).
- After saving a scanned receipt, the app may offer once to share anonymous prices (ABA-1042).

**Internal**

- Blog: the Erste and Revolut statement articles open with how to download the statement (ABA-1043,
  ABA-1044).

---

## 1.59.0 - 2026-12-25

**Loans, debts and insurance**

- **Loan interest rate changes**: record a new rate from a given date, and the schedule, balance and
  payoff date are recalculated from then on (ABA-1015).
- **Real loan overpayments**: record an extra payment you actually made, link it to its expense, and
  see how much interest and time it saved (ABA-1034).
- **Instalment plans** can be edited, and a payment marked paid by mistake can be undone
  (ABA-1023).
- **Overdue debt follow-ups**: a reminder keeps coming until the debt is settled, or you snooze it
  (ABA-1019).
- **Car insurance linked to its vehicle**: the policy shows on the car and reminds you once, not
  twice (ABA-1017).
- **Policy documents and insurance claims** are kept on the policy itself (ABA-1018).

**Accounts**

- **Restore a deleted account** within 30 days (ABA-1016).
- Members of a shared account are told when it is deleted or restored (ABA-1020).

**Import and transactions**

- **The account and category of each statement row are suggested** from your earlier records. Change
  them for one row or for a whole payee, and import one statement into several accounts at once.
  Works for banks and Wise (ABA-1039, ABA-1040, ABA-1041).
- **Nubank CSV and OFX statements** for Brazilian banks (ABA-1030).
- **monobank CSV statements** import without column mapping (ABA-1033).
- **Filter by cash or card**, and ask the chat what you paid by cash or with a given card
  (ABA-1031).
- **Attach payslips and invoices to an income** (ABA-1032).

**AI**

- Chat and receipt reading move to GPT-6, the voice digest to gpt-audio-1.5 and voice input to
  gpt-transcribe, ahead of OpenAI retiring the older models (ABA-1011, ABA-1012, ABA-1013).

**Fixes**

- Month-end close-out lists the possible duplicates and the recurring bills not logged yet, instead
  of opening all transactions. Identical purchases can be marked as not duplicates, and a bill
  entered by hand or captured from the bank now counts as logged (ABA-1037).
- A recurring bill with a short name is no longer ticked as paid by a shop that only contains it,
  such as "Gaz" in "Magazyn", so its reminder arrives (ABA-1038).
- Re-sending an offline expense now also updates its time (ABA-1022).
- Undoing a payment or editing an instalment plan shows at once when the plan was opened from a
  reminder or a link (ABA-1036).
- The wallet detail screen has a proper title in its header (ABA-1026).

**Internal**

- The production deploy runs API, admin and inbound-mail lint, typecheck and tests first, and stops
  on a failure (ABA-1021).
- The API production build leaves out test files, so it fits in the server's memory (ABA-1035).
- Refactors with no change in behaviour: expense store actions (ABA-1024), OpenAI model ids in one
  file (ABA-1025), root stack screen options as a route table (ABA-1026), the shopping list route
  (ABA-1027), receipts and line items out of the expenses service (ABA-1028), the desktop
  transactions screen (ABA-1029).
- Blog: three pages made easier to quote as answers (ABA-1014), a Polish guide to downloading a BNP
  Paribas statement and a Polish article on a student's monthly budget.

---

## 1.58.0 - 2026-12-22

**Loans, insurance and subscriptions**

- **Bank loans and mortgages**: enter the terms and see the payment schedule, remaining balance,
  interest paid and payoff date, correct the balance to match your bank, and check what paying
  extra each month would save (ABA-1006).
- **Insurance policies**: premiums, yearly cost and its share of your income, with reminders 30 and
  7 days before a policy renews (ABA-1005).
- **Annual plan comparison**: enter a subscription's annual price and see what you would save and
  when it breaks even (ABA-995).
- **Savings from cancelled subscriptions** are shown in the subscription list (ABA-996).

**Privacy and security**

- **Private expenses** in shared accounts: the other members see only the date, the category and who
  added it, while the amount still counts in totals; you can set a date when it opens up (ABA-1003).
- **Two-factor sign-in** with an authenticator app and recovery codes, where the server has it
  switched on (ABA-1004).
- After you end sessions or change your password or email, another device can no longer sign itself
  back in from a saved restore key (ABA-1009).

**Everyday use**

- **Unfinished expenses** are kept as a draft you can resume later (ABA-1007).
- **Price per kg or litre** in price history and on the receipt price check (ABA-998).
- **Bank statement check**: entries the statement confirms are ticked as checked, and you can see
  the ones it did not confirm (ABA-999).
- **Share a transaction** as text, with switches for what to leave out (ABA-997).
- **Archive a category** to hide it from pickers without losing its history (ABA-1002).
- **Away mode** pauses logging reminders during a holiday or illness (ABA-988).
- **Export all my data** from every account as one ZIP (ABA-1001), and a reminder when you have no
  recent backup (ABA-1000).

**AI assistants and API**

- The MCP connector and the public API can read receipt items, prices, debts, shopping lists, goals,
  tags and projects; assistants can change expenses, incomes and shopping lists only if you allow
  it when connecting (ABA-989, ABA-990, ABA-991).
- Assistants find items on Polish receipts when asked in another language (ABA-992).

**Fixes**

- The Telegram bot reconnects by itself after a network failure (ABA-1008).
- The count of changes waiting to sync includes child costs, and syncing by hand sends them
  (ABA-994).
- Re-activating a cancelled subscription no longer books the payments of the cancelled period
  (ABA-1010).

**Internal**

- Documentation audit of the sync and savings goal pages (ABA-993).

---

## 1.57.1 - 2026-12-19

**Fixes**

- Category picker: **All…** is now the first chip in the row, so the full category list is always
  one tap away; before, it could sit off-screen at the end of the row and look as if categories
  were missing (ABA-987).
- Category picker: the row of frequent categories no longer empties after a sync replaces category
  ids while a form is open (ABA-987).

---

## 1.57.0 - 2026-12-18

**Read your receipts and your money more easily**

- **Discounts on receipt items**: when a discount is printed under a product, the item shows the
  price you paid with the regular price struck through, and the total lists all discounts. You
  can add or fix an item's discount by hand; an older receipt with its photo saved gets its item
  discounts with **Read item discounts**. Price history and your inflation index keep the regular
  price, and a purchase on a discount is marked **On promo** with what you paid. The Telegram,
  WhatsApp and Slack bots show and save item discounts too (ABA-986).
- **What changed**: a card on the Analytics tab with the categories that moved most against last
  month (ABA-981).
- **Several expenses in one chat message**: tell the AI chat about a few purchases at once and
  confirm them together (ABA-982).
- **Home-currency equivalent** under transactions in another currency (ABA-978).
- **Shopping list budget**: give a list an optional cap and see what is left to spend (ABA-983).
- **Rate AI chat answers** with a thumbs up or down and a reason (ABA-985).
- **Text size** setting for the whole app (ABA-980).
- **Haptic feedback** on save, delete and crossing a budget, with a Settings toggle (ABA-984).
- **Sign out of all other devices** from Settings (ABA-979).

**Under the hood**

- Shared receipt-saving code for the Telegram, WhatsApp and Slack bots (ABA-977); large screens
  split into smaller parts (ABA-972–ABA-976); the project knowledge base reorganised (ABA-970,
  ABA-971).

---

## 1.56.1 - 2026-12-17

**Fixes**

- Android: saving an expense into a category you had just created no longer closes the app (ABA-969).
- Transactions list: inside one day the most recently added transaction is now on top (ABA-969).
- Expense form and details: the tip field has its proper label in every language instead of a
  placeholder text (ABA-969).
- Month calendar in Analytics: tapping a day opens that day's transactions straight away (ABA-968),
  and the drill-down names the month and translates the week bars (ABA-966).
- Android: a shared expense document keeps its own file name (ABA-967).

---

## 1.56.0 - 2026-12-10

**See where the money went**

- **Merchant page**: tap a merchant to see lifetime and this-year spend, the average basket,
  a 12-month trend and every purchase, with its learned category and any monthly cap. Open it
  from an expense, the Analytics merchant list or merchant settings (ABA-958).
- **Month calendar** on the Analytics tab: each day shaded by how much you spent; tap a day to
  see its transactions (ABA-961).
- **How it was paid**: tag an expense as cash, card, transfer or other, and name the card.
  Analytics shows the split by payment method (ABA-959).
- **Tips on their own**: record the tip separately from the total, with 5/10/15/20% chips, and
  see your tips in Quick Insights (ABA-957).
- **Running total in multi-select**: selected transactions are totalled in your display
  currency; tap the total to copy it (ABA-960).
- **Search past AI chats** from the chat history (ABA-956).
- **Wrong account?** When an expense's merchant is almost always booked on another of your
  accounts, the app and the Telegram, WhatsApp and Slack bots offer to move it in one tap (ABA-948).
- **Filled in for you**: how you paid is read from a scanned receipt (cash, card and its last
  four digits), from bank statements and from bank notifications (ABA-962).

**Fixes**

- Web: bank-statement and Wise import previews work again (ABA-951).
- AI chat remembers what a chart it drew contained, so follow-up questions about it are answered
  correctly; the bots show tables as lists (ABA-950).
- Monthly report e-mails and digests are processed in batches, more reliably (ABA-955).
- A receipt printed with the chain's legal company name now matches your earlier purchases there,
  so the "move to another account" hint appears for it too (ABA-963).
- Web: the expense window shows the payment method and tip, and the chat sidebar has search
  (ABA-964).

---

## 1.55.0 - 2026-12-08

**Recurring payments that match the real bill**

- **Recurring expenses now remind instead of booking themselves.** On the due day you get a
  "time to pay" notification; tap it (or **Record** in Bills this month) to log the payment with
  the real amount. Water, electricity and gas no longer get a copy of last month's amount, and a
  bank-push or imported payment is no longer counted twice. Subscriptions still book themselves (ABA-945).
- **A recurring bill ticks at any amount** once a payment of that series, or one with the same
  name, arrives (ABA-945).
- **Recurring expenses are marked** with a repeat icon in the list, can be shown on their own with
  the "Recurring only" filter, and the expense screen shows the series with a way to stop it (ABA-946).

**Faster entry**

- **Compact category picker**: one row of the categories you use most, plus **All…** with search
  and **New category**, instead of a grid that filled the screen (ABA-947).

**Fixes**

- Web: expense documents now show in the desktop expense dialog too (ABA-942).

---

## 1.54.0 - 2026-12-08

**Know what is left to pay, and what you can change**

- **Bills this month** on the Analytics tab: subscriptions, recurring payments, instalments and
  debts due this month in one checklist. A bill ticks itself when a matching payment lands; a
  near-match is only suggested (ABA-937).
- **Essential vs flexible**: a new Analytics card splits your spending into what you must pay and
  what you could cut, with a six-month trend. Relabel any category with one tap (ABA-940).
- **Overlapping subscriptions**: the subscriptions screen points out when you pay for two services
  that do the same job (music, video, storage, news, fitness) and links to cancelling one (ABA-943).

**Fewer mistakes, more trust in the numbers**

- **"Did you mean 12.50?"**: when a typed amount is far above what you usually spend in that
  category, the app asks once before saving. You can turn it off in Data settings (ABA-938).
- **Checked against the bank**: tick each expense once you have matched it with your bank, see
  "N of M checked", show only unchecked ones, or tick everything shown at once (ABA-944).
- **Budgets from your history**: an empty budget list now offers monthly limits based on your last
  three months of spending. Adjust the amounts, pick the categories, confirm (ABA-941).

**Documents**

- Attach invoice PDFs and warranty photos to an expense: up to three files per expense, opened
  and shared from the expense screen (ABA-942).

**Fixes**

- Scanning a fuel receipt with the fuel log filled in no longer reports a false failure, and the
  same scan can no longer be saved twice (ABA-933).
- Moving an expense to an account that already holds the same bank transaction now explains why
  it cannot move instead of a generic error, and a bank notification is no longer booked twice
  after switching accounts (ABA-935).
- "Worth it?" ratings no longer disappear after a sync.

---

## 1.53.0 - 2026-12-06

**Each tool lives where you think about it**

- The "My tools" group has left Settings. Its tools moved to where they belong (ABA-931):
  - **Plan** gains three sections: **Groups** (after Debts), **Shopping list** and **Purchase
    requests** (after the Wishlist). Purchase requests show only in shared accounts, and the dot for
    requests awaiting your vote now sits on that section's header.
  - **Wallet** is a permanent row in the account menu, on the phone and in the web top bar. It
    cannot be hidden and works for every role.
  - Search in the feature catalog still finds all four tools.

**Bank import**

- **PrivatBank**: import the XLSX statement from Privat24. PrivatBank is in the bank list when the
  app is in Ukrainian or Russian, and "Detect automatically" recognises the file in any language.
  Amounts are imported in the card currency; a purchase in another currency keeps its original
  amount in the description (ABA-932).

---

## 1.52.0 - 2026-12-05

**Hints right where a feature helps**

- **Context hints**: a small hint appears on the screen where a feature becomes useful, about the
  thing in front of you, and opens it with that thing already filled in. Dismiss it with the ✕ and
  that hint never comes back for the same subject (ABA-927, ABA-928). For example:
  - the account switcher offers "All accounts together", and a caption under the month total says it
    covers this account only;
  - two similar categories, or one shop spelled two ways, can be merged in one tap;
  - after you change an expense's category, you can move the other expenses from that shop too;
  - an expense in one account and the same income in another can be recorded as a transfer;
  - a charge that repeats every month can be tracked as a subscription;
  - holding several currencies in the wallet suggests a rate alert;
  - a category you haven't used for a long time can be merged away;
  - reports can cover all accounts;
  - a shared receipt can be split by item;
  - a filter you use again and again can be saved as a view.

**Fixes**

- On the web, the "save this filter as a view" hint no longer shifts the filter column under your
  mouse (ABA-929).
- The monthly summary on the reports screen now updates for the current month instead of showing
  figures cached at the start of the month, and it counts expenses and incomes in every currency,
  converted into yours (ABA-930).

---

## 1.51.0 - 2026-12-05

**Find what the app can do**

- The Budget tab is now **Plan**: budgets, goals, debts and instalments, subscriptions, the
  wishlist, closing the month and the planning tools on one screen, each section with "+" and
  "See all". The old budgets list is one tap away under "All budgets", and Subscriptions moved here
  from Settings (ABA-923).
- **All features**: a catalog of everything the app does, grouped by job, with search over features,
  settings and help, and a fallback that asks the assistant. On the web, `Ctrl`/`Cmd`+`K` opens it
  from anywhere (ABA-921).
- **For you**: one suggestion on the home screen for a feature that fits what you already do, with
  "Try it" and "Not now" (ABA-922).
- **Your first week**: in their first seven days, new users see the basics on the home screen —
  first expense, a receipt, an income, the wallet balance, a budget and a goal — ticked off as they
  do them. It replaces the setup checklist on the web dashboard (ABA-924).
- Settings are drawn in labelled groups, with your tools first (ABA-920).

**Fixes**

- Signing out while the app was refreshing your profile could leave profile data on the device
  (ABA-925).

---

## 1.50.0 - 2026-12-03

**Plan before you spend**

- Wishlist with a waiting period: add something you want with its price, pick a wait (24 hours,
  7 days, 30 days or your own), and decide again when the wait ends — buy it or drop it. Each wish
  shows whether it fits today's safe-to-spend amount, and dropped wishes add up under "Saved by
  waiting". Open it from Analytics → Wishlist (ABA-903).
- Instalment plans (Klarna, PayPo, 0% store plans): add a plan on Debts & Loans, see what is left
  and what is due in the next 30 days, and pay the next instalment with one tap — it is booked as
  an expense. A reminder arrives before each payment (ABA-914).

**Shared accounts and trips**

- Comments on transactions: in a shared or trip account, open a transaction and ask "what was
  this?" in its comment thread. The person who added it gets a notification, and the list shows a
  comment count (ABA-917).
- An ended trip gets a shareable recap card with what the trip cost (ABA-901), and a new trip can
  start from a budget suggested by your past trips (ABA-912).

**Imports, categories, subscriptions**

- Bank statement import spots transfers between your own accounts and saves them as one transfer
  instead of an expense plus an income (ABA-902).
- Merge a category into another: its transactions, budget limits and rules move over and the
  duplicate is deleted. Deleting a category that still has transactions now offers this instead of
  a dead end (ABA-915).
- "Cancel or manage" on a tracked subscription opens the service's own cancel page for 36 popular
  services, and asks afterwards whether you cancelled (ABA-916).

**Analytics, receipts, chat**

- Weekday spending shows the average per day and the heaviest day's share, and a new Habits card
  shows what repeated small purchases add up to in a year (ABA-913, ABA-918).
- Export the receipts you filtered in the Receipts section as one ZIP with an index (ABA-911); a
  PDF receipt now shows its whole page on the expense screen (ABA-905).
- Pin questions you ask the assistant often and re-ask them with one tap (ABA-908).

**Look and speed**

- Text is easier to read: every theme and accent colour now meets the WCAG AA contrast level, the
  dark theme uses dark ink on bright buttons, and all text is drawn in the app's Montserrat font
  (ABA-893–ABA-899).
- Faster start and lighter screens: the app does less work on launch and redraws the dashboard
  less often; the web version loads a much smaller bundle (ABA-904, ABA-906, ABA-907, ABA-909,
  ABA-910).

**Under the hood**

- claude.ai can now connect to your data through the read-only connector (ABA-891); website
  articles and help updates (ABA-887–ABA-890, ABA-892); shared bot receipt code (ABA-900).

---

## 1.49.1 - 2026-12-02

**Receipts and expenses**

- A receipt's automatic split across categories can now be edited on the expense screen, not only
  deleted: tap the pencil next to the split. Leave a single category and save to remove the split
  and move the whole expense into that category (ABA-885).
- Fixed: adding, changing or deleting a receipt item on the expense screen now moves the expense
  total by that item's price; **Extract items** still never changes the total. Items added by hand
  or re-extracted from a receipt are now saved to your account too, instead of only on the phone
  that added them (ABA-886).

---

## 1.49.0 - 2026-12-01

**Charts from a question**

- Ask the assistant for any chart in your own words, for example "pie chart of what I spent on the
  renovation", "my Biedronka spending by month" or "coffee by week as a line". The app shows an
  interactive chart card with a Share button; Telegram, WhatsApp and Slack send the chart as an
  image. A topic word finds your categories even when they are named in another language
  (ABA-882, ABA-883).
- Charts can also be broken down by receipt item ("what did the renovation money go on"), by
  weekday and by member of a shared account. When a word matches both a project and a category,
  the bots offer a button to redraw it the other way (ABA-884).
- Ask Telegram to send a favourite chart every week or month with `/chartdigest` (ABA-879).

**Chat**

- An empty chat suggests questions you can tap, based on your own budgets, debts and goals
  (ABA-877).

**Expenses and planning**

- "Repeat today" on an expense creates the same purchase dated today, ready to edit (ABA-878).
- Emergency fund runway: a home widget and a Goals header show how many months your savings would
  last, with one-tap 3- and 6-month goals (ABA-880).
- Month-end close-out: a checklist of uncategorized transactions, possible duplicates and missing
  monthly bills, with a reminder two days before the month ends (can be turned off in
  notification settings) (ABA-881).

---

## 1.48.1 - 2026-12-01

**Fixes**

- PDF receipts now show their pages on Android — in the Receipts list, on the expense screen and
  in chat. In 1.48.0 the preview never finished and only the document icon appeared (ABA-876).
- Groundwork for rating purchases as worth it or not; nothing changes in the app yet (ABA-875).

---

## 1.48.0 - 2026-11-30

**Receipts**

- A new "Receipts" screen lists every saved receipt photo or PDF. Open it from the receipt icon at
  the top of the Transactions tab (on a computer, the "Receipts" button above the table), or add it
  to the home screen quick actions. Search by store or description and filter by period (this month,
  last month, 3 months, this year, or your own dates from a calendar), by store, by category or by
  amount; tap a receipt to open its expense (ABA-871, ABA-872, ABA-873).
- PDF receipts now show their pages like a photo: in the Receipts list, on the expense screen and
  in chat. On a computer a PDF opens right in the preview pane (ABA-873, ABA-874).
- Ask the assistant "show me the receipt from Lidl yesterday": in the app it answers with a card
  showing the receipt, and Telegram, WhatsApp and Slack send the receipt photos themselves
  (ABA-870).

**Bots**

- Telegram, WhatsApp and Slack can send your analytics as chart images: spending by category,
  budgets, trends, income vs expense, top merchants, a spending calendar and more, picked from a
  grouped menu (ABA-863, ABA-864, ABA-865).

**Web**

- Privacy mode can be switched from the eye button in the desktop top bar (ABA-862).

**Fixes**

- The recurring-expense notification names the period in your language instead of in English
  (ABA-861).
- The assistant finds answers in the help center more reliably (ABA-844); restored transactions
  show up in chat answers right away (ABA-845); the quiet-hours help moved under Notifications
  (ABA-846).
- New feature overview on the ai-budget.pl homepage and refreshed Google Play screenshots with a
  promo video (ABA-866, ABA-869).

---

## 1.47.0 - 2026-11-28

**Help and support**

- A reply from the developer you have not read also arrives by e-mail: right away if the app
  can't send you a push, otherwise after 12 hours. One e-mail per batch of replies, with a
  one-click unsubscribe (ABA-857).
- The help center gains the AI assistant connector (MCP) and Utilities sections, and the Settings
  page explains the new options (ABA-860).

**Privacy**

- "Share usage statistics" in Settings → Security & Encryption: the app now records which screens
  you open and whether actions such as adding an expense succeed — never amounts or what you write
  — so we can see which features are used. On by default; turn it off any time and nothing is
  recorded (ABA-859).

**Web**

- The support chat no longer breaks when the browser offers to translate the page; the page now
  declares the app's language (ABA-858).

---

## 1.46.0 - 2026-11-27

**Help and support**

- Write to the developer from inside the app: Settings → "Write to the developer" (or the card on
  the Help screen). Write in any language; replies arrive in your app language with the original
  one tap away, and a push tells you when one comes in. Works on the phone and on the web
  (ABA-856).

---

## 1.45.0 - 2026-11-27

**Spending**

- Privacy mode: one tap on the eye in the home header hides every amount on screen — handy in a
  café or on a shared screen. Shared images, texts and the home-screen widget keep real figures
  (ABA-847).
- Saved views: save a search or filter on Transactions and bring it back with one tap, on the
  phone and the desktop (ABA-848).
- A calculator in the amount field: type `12.50+8*2` and the result is saved (ABA-851).
- Abroad, the expense form suggests the local currency; once you accept it, a chip shows which
  currency is in use and switches back in one tap (ABA-855).

**Budgets and limits**

- "Spend less than…": when creating a budget, start from last month, the same month last year or
  the 3-month average and cut it by a percentage (ABA-850).
- A monthly cap for a single merchant, with a progress bar on the Merchants screen and a push at
  80% and 100% (ABA-853).

**Wallet and bills**

- Credit cards: set the statement and payment days and a limit to see this cycle's spend, the
  dates and a limit bar, with a reminder 3 days before the payment is due (ABA-852).
- Utility readings: add consumption (kWh, m³, GJ) to a utility bill and follow usage and the unit
  price over time (ABA-849).

**Notifications**

- Quiet hours: turn them on in notification settings and non-urgent pushes wait until the
  window ends (22:00–08:00 unless you change it) (ABA-846).

**Chat**

- Ask the assistant how the app works — it answers from the help center with links to the
  articles (ABA-844).

**Import**

- Statements from German banks: Sparkasse, DKB, ING, N26, Commerzbank, comdirect and more
  (ABA-843).

**Fixes**

- Transfers made offline are sent as soon as the connection or the app comes back (ABA-839).

**Behind the scenes**

- Server groundwork for a 30-day "Recently deleted" list with restore (ABA-845), for linking
  a refund to its original expense so category spend nets out (ABA-854) and for a service
  reminder by kilometres (ABA-838); weekly reporting and
  wiki housekeeping (ABA-840, ABA-841, ABA-842).

---

## 1.44.0 - 2026-11-23

**All accounts**

- Analytics across all your accounts: spent, income and net for any period, a line per account
  with the change against the previous period, a monthly chart, and switches to leave accounts
  out. Categories with the same name are added up across accounts. From Analytics and Net worth,
  with two or more accounts; phone and desktop (ABA-836).
- Account groups (Pro): put accounts together, for example your properties, and compare them side
  by side — income, costs and the result per account and per month (ABA-836).
- A consolidated report: one CSV, Excel or PDF for all accounts or a group, with an Account column,
  subtotals per account and a grand total — choose the scope on the Reports screen (ABA-836).

---

## 1.43.1 - 2026-11-20

**Fixes**

- Android: with the app language set to Portuguese (Portugal or Brazil), the home screen showed
  "Something went wrong" right after sign-in (since 1.41.0). Fixed (ABA-835).

**Pets**

- Category rules for pets: expenses in a chosen category are attributed to a pet automatically,
  your own choice on an expense always wins; a pet field on the expense screen (ABA-833).

**Behind the scenes**

- A new ad film for pet costs (ABA-834).

---

## 1.43.0 - 2026-11-19

**Pets**

- Pet costs: add your pets in Settings, assign expenses to a pet (many at once from Transactions)
  with a kind — food, vet, grooming, supplies, insurance — and see each pet's cost by month and
  kind, on the phone and the desktop, with a card on the Analytics tab. Reminders 14 and 2 days
  before the next vaccination and flea & tick treatment (ABA-828, ABA-831).

**Cars**

- A vehicle screen with costs by month, the consumption trend and every cost (ABA-811).
- Insurance, inspection and service dates and a service odometer target, with pushes 14 and 2
  days ahead and when the odometer nears the target, "due soon" chips, and an offer to move the
  date a year forward when you log the cost (ABA-827, ABA-829).
- A petrol-station receipt prefills the fill-up: enter the odometer and it is logged — in the app
  and, through an "Add to fuel log" button, in the Telegram, WhatsApp and Slack bots (ABA-826,
  ABA-830).

**Bots**

- Every bot write says which account it went to, and switching account needs the full name
  (ABA-812).

**Security**

- Encryption routes check the account in the path; profile updates accept only profile fields;
  viewers cannot import (ABA-807). Bot linking codes, Google auto-link and sign-in rate limits
  hardened (ABA-808). A password or e-mail change signs out every other session (ABA-809).
  Dependency security updates (ABA-810).

**Reliability**

- The app now reports an unexpected error screen to us, with the error itself, so a crash can
  be fixed without asking you to reproduce it (ABA-832).

**Behind the scenes**

- Admin shows each user's app version and platform (ABA-813). Shared-expense pushes deduplicated
  across restarts and exchange rates cached in Redis (ABA-817, ABA-821). Service and screen
  refactors with no change in behaviour (ABA-816, ABA-818, ABA-819, ABA-820, ABA-822, ABA-823,
  ABA-824, ABA-825). German site and llms.txt updates (ABA-814, ABA-815).

---

## 1.42.0 - 2026-11-16

**Analytics**

- Income against spending with the savings rate, and fixed against flexible spending; an account
  can mark which expense categories are fixed costs (ABA-763, ABA-777).
- A 30-day balance forecast, with subscriptions, recurring expenses, planned purchases and
  borrowed debts due; money owed to you and irregular income can be counted on request (ABA-764,
  ABA-775, ABA-786, ABA-787).
- Each category compared with the same period last year (ABA-797), a spending calendar of the
  year's days with an average by day of the month (ABA-798), and net worth across all your
  accounts with its last 12 months (ABA-799).
- A period still in progress is compared with the same days of earlier periods, and the anomaly
  list is corrected (ABA-762). Merchants are grouped regardless of letter case and show visits and
  the average ticket (ABA-765). On the phone the discover banners are one horizontal strip (ABA-766).

**Financial month**

- An account whose month starts on a payday is followed everywhere: the Analytics tab, home
  totals and the Net Profit trend, the Spending Story, the monthly Wrapped and its push, report
  periods, Safe-to-Spend, Fat Finder, the monthly digest e-mail and the AI chat (ABA-767, ABA-778,
  ABA-779, ABA-781, ABA-782, ABA-783, ABA-789, ABA-790, ABA-791, ABA-792, ABA-795). Cached month
  figures are dropped when the start day changes (ABA-793).

**Safe-to-Spend**

- Says so when it starts from a wallet balance that was never set, and marks the figure, offline
  too (ABA-773, ABA-785, ABA-794). Offline it is computed by the server's own rules (ABA-772).
  A balance already below zero is said as such instead of predicting a shortfall for today
  (ABA-768).

**Children and cars**

- Children and vehicles belong to an account, as each screen now says; an unused child can be
  deleted, and either can be moved to another account (ABA-800, ABA-801). A child can have
  categories whose expenses all go to them (ABA-802).
- What a car costs: fill-ups with consumption, and also fuel without litres, service, insurance,
  parking, tax and other costs, by hand or by category, with a 12-month ownership total (ABA-796,
  ABA-803, ABA-804). Many expenses can be assigned to a vehicle at once from Transactions
  (ABA-805), and the vehicles appear on the Analytics tab (ABA-806).

**Subscriptions**

- Expenses booked by a subscription renewal, past ones included, are linked to their
  subscription (ABA-776, ABA-788).

**Fixes**

- Monefy and Wallet exports from the US locale read dates month-first instead of failing the
  preview (ABA-760). Date-only transactions land on their own calendar day in Analytics, west of
  UTC too (ABA-770, ABA-774). Past months of the wallet balance history use each month's closing
  rate (ABA-771). The Financial Health Score weighs debts by the overdue amount (ABA-769).
  Portuguese translations polished (ABA-761).

**Behind the scenes**

- Malformed request bodies get their own 4xx instead of a reported 500 (ABA-759); a flaky web
  telemetry test fixed (ABA-780).

---

## 1.41.0 - 2026-11-15

**Languages and currency**

- AI Budget is now available in Portuguese (Portugal) and Portuguese (Brazil), as two complete
  languages across the app, the Telegram, WhatsApp and Slack bots, notifications, e-mails, PDFs,
  the AI chat and the help center. The Brazilian real (BRL) is added as a currency (ABA-755).
- Pro and Business can be bought in Brazilian reais (ABA-757).

**Reliability**

- An income saved on a bad connection is retried until the server accepts it, and an income
  deleted offline is retried too instead of coming back (ABA-754).

**Help**

- The help center no longer describes receipt deposits as money you get back; it says the
  deposit is already paid (ABA-756).

**Behind the scenes**

- AI assistants (MCP) can now connect even when the connector is named after the app, such as
  "ai-budget" (ABA-753). Portuguese blog articles and localized landing screenshots on the
  marketing site (ABA-758).

---

## 1.40.0 - 2026-11-13

**Children's costs**

- Name your children once, then assign a whole expense or single receipt lines to a child.
  Each child gets a cost overview on phone and desktop web, an 800+ coverage card, a share card
  and, on Pro, a PDF expense statement suitable as evidence (ABA-747, ABA-748).

**Promo leaflets**

- Share screenshots or a PDF of a store's promo leaflet and see which promotions match what you
  usually buy. Results stay until the leaflet expires; open it from the share sheet or the
  shopping list (ABA-746).

**Receipts**

- A receipt too long for one photo can be shot as 2–4 overlapping parts and becomes one expense,
  in the app and in the Telegram, WhatsApp and Slack bots (ABA-751).
- A scanned receipt that duplicates an expense you typed, dictated or sent to a bot is offered
  as a merge (ABA-743); the bots can now merge a receipt into the matching expense (ABA-745).
- Receipts paid largely with coupons no longer fail the totals check (ABA-752).

**Reliability**

- An expense saved on a bad connection is retried until the server accepts it, receipt lines
  included, and an expense deleted offline no longer comes back (ABA-749).

**Behind the scenes**

- A read-only connector for AI assistants (MCP) over the public API, switched off for now
  (ABA-750). External uptime monitoring; bot logs no longer contain the bot token (ABA-751).

---

## 1.39.0 - 2026-11-10

**Sharing**

- **Share AI Budget** in Settings opens your phone's share sheet with a short message, a Google
  Play link and a browser link for iPhone and computer users; on the web the message is copied
  if the browser cannot share. Shared images (Wrapped, Inflation Shield, Real Salary) now always
  carry ai-budget.pl (ABA-741).

**Getting started**

- The phone's get-started screen leads with scanning a receipt, the quickest first entry; the
  desktop still leads with import (ABA-735).
- A budget no longer needs a name: leave it empty and it is named after its single category,
  or else its period ("Monthly Budget") (ABA-732).
- A user who signed up a day ago and logged nothing gets one push that opens the receipt
  scanner (ABA-737), and after three days one e-mail with an unsubscribe link (ABA-738).
- For a user with no transactions yet, the AI chat helps add the first expense (ABA-736).

**Ratings**

- The Google Play rating request can also appear after ten hand-entered expenses, not only
  after a receipt scan (ABA-733).

**Behind the scenes**

- Play links on the bill-split and group guest pages are tagged so their installs are
  attributed (ABA-734); budget-save failures record why they failed (ABA-732).
- Admin: users table opens on Last Active with expense counts (ABA-730), an activation and
  retention report (ABA-731), and broadcasts limited to recently active users (ABA-742).
- Weekly growth digest, dated reminders and a blog bank-claims check in CI (ABA-740); blog
  titles and the Play short description matched to search intent (ABA-739).

---

## 1.38.1 - 2026-11-09

**Fixes**

- Launcher shortcuts and the home-screen widgets open Add expense, Scan receipt and Voice once,
  with the home screen underneath, so Back returns to it (ABA-728).
- The "Waiting to sync" chip no longer counts deleted entries, which never need syncing
  (ABA-729).

---

## 1.38.0 - 2026-11-09

**Faster capture (Android)**

- **Share a payment text into the app.** Share an SMS, e-mail or chat message with AI Budget
  and it opens a prefilled expense to check and save — nothing is saved automatically, and a
  text that is not a payment is refused (ABA-719).
- **Long-press the app icon** for Add expense, Scan receipt and Voice (ABA-720).
- **Location is on by default** for new hand-entered expenses, so they land on the expense
  map too; switching it off in settings is kept (ABA-701).

**Currencies**

- **Seven new currencies:** CZK, SEK, NOK, DKK, HUF, RON and CHF (ABA-721).

**Shared accounts**

- **Who spent how much.** Analytics on a shared account shows spending per member, on the
  phone and on the web (ABA-724).

**Alerts**

- **"Normal for me".** Mark an alert as normal and the same alert for that merchant (or that
  category, for spikes) stops coming back; manage muted alerts in a new list (ABA-726).
- The category spike alert now counts receipts split across categories correctly (ABA-400).

**Wallet**

- **Balance corrections are shown separately** in the monthly history chart, so a manual
  correction no longer looks like unexplained income or spending (ABA-717).

**Getting started and sync**

- **Try the app with sample data.** A new user can explore a ~3-month sample account kept
  only on the phone, then start fresh with one tap (ABA-723).
- **Waiting-to-sync chip.** Settings shows how many changes are still only on this phone,
  and lets you sync now (ABA-722).

**AI chat**

- Asked how much a category cost "in total", the assistant now answers for the whole
  history rather than the current month (ABA-714).

**Fixes**

- Web: creating a category no longer hides all other categories until a reload (ABA-712).
- The purchase-requests help page now matches the app in all 9 languages (ABA-702).

**Under the hood**

- Edit history for shared transactions is now recorded on the server (ABA-725); vehicles and a
  fuel log API (ABA-727); a public API with OAuth connect, not yet switched on (ABA-707,
  ABA-709, ABA-713); tighter account scoping in sync (ABA-708); refactoring (ABA-718);
  dependency updates (ABA-711).

---

## 1.37.0 - 2026-10-28

**Receipts**

- **Zoom into a receipt.** Open a receipt photo from a transaction or from the scan
  confirmation screen to view it full screen. On the phone, pinch to zoom up to 5×, double-tap
  to zoom in on that spot and back, and drag to move around; on the web, use the mouse wheel,
  drag, double-click or the +/−/fit buttons. PDF receipts are unchanged (ABA-700).

---

## 1.36.0 - 2026-10-27

**Categories: subcategories**

- **Subcategories.** File a category under another one, e.g. Bread, Cheese and Snacks under
  Groceries, or Beer and Wine under Alcohol. In a budget, the parent's line counts its
  subcategories too and shows their breakdown underneath; category pickers list
  subcategories under their parent (ABA-696).
- **Drag and drop in Settings → Categories.** Long-press a category and drop it on another
  one to make it a subcategory; drop it on the line between top-level categories to move it
  back. Name, colour and icon are never changed by a move (ABA-699).
- **Income categories get subcategories too**, with the same parent picker and grouped
  pickers (ABA-699).

**Analytics**

- **Tap a category to see its subcategories.** The spending and income donuts show each
  parent as one slice that includes its subcategories; tapping it opens that category's
  own breakdown, with "All categories" to go back (ABA-699).

**Languages**

- **Standard categories follow the app language.** Groceries, Transport, Gifts and the
  other built-in categories are shown in the language you pick, and switch with it; a
  category you renamed keeps your name in every language (ABA-698).

**Already working before this update** (server-side, live for every app version)

- **No more duplicate categories from receipts and bots**: an automatically proposed
  category that already exists (in any language, or as a subcategory) reuses it (ABA-696).
- **The deposit category is found in any language** after a language switch, so receipt
  deposits no longer create a second one (ABA-697, ABA-698).

---

## 1.35.0 - 2026-10-25

**Wallet**

- **Correct a balance by entering the real amount.** When a wallet's balance has drifted
  from what is actually in the account, type the real figure and the app records the
  difference as a correction that changes the wallet only, never your spending or income
  totals (ABA-692).

**Faster capture**

- **A one-time tip after repeated manual entry.** After ten expenses typed by hand, the app
  suggests a faster way in once: scanning a receipt, voice, the chat bots, a statement
  import, or bank notifications on Android. Anyone already using one of them never sees it
  (ABA-682).

**Fixes**

- **Categories stay put after an edit syncs.** The app now sends a transaction's category by
  id, with the name only as a fallback, so a category that shares its name with another one
  can no longer be swapped in on sync (ABA-668).
- **Receipt lines show their quantity** on the confirm card and on the saved expense
  (`2 × 3,49 zł`); a line whose unit price was never read shows `×2` instead of
  `2 × 0,00 zł` (ABA-663).
- **Expenses captured from bank notifications** (Android) are described by the shop name
  alone, without an English "(auto-captured)" suffix in every language (ABA-695).

**Already working before this update** (server-side, live for every app version)

- **Income categories no longer vanish after re-assignment**: a category sent by name is
  matched within its own type and live categories win over deleted ones (ABA-666).
- **Receipts with a packaging deposit split by category correctly** — the deposit is counted
  when the discount is checked (ABA-664).
- **Community prices**: reads are switched on (they appear once enough receipts are in), and
  recent receipts of consenting users are re-read so they count (ABA-642, ABA-662).
- **A shorter group link**: `ai-budget.pl/g/…` (ABA-649).

---

## 1.34.0 - 2026-10-10

**Shared expense groups (new)**

- **Split ongoing costs with friends by a link.** Create a group for a flat, a trip or a
  team, share the link or QR code, and friends without the app join from a browser.
  Balances and a short "who pays whom" plan update after every expense (ABA-640). Join
  under a name that is already on the list from the app too (ABA-647).
- **Expenses in another currency** are converted into the group's currency once, at the
  rate on the day you save, and show both amounts (ABA-654).
- **Itemised expenses**: add a receipt's lines and let each member tick what they had;
  whatever nobody claims stays with the payer (ABA-655, ABA-656).
- **Pay part of a debt** or a custom amount, never more than is owed (ABA-652).
- **Owner tools**: hand the group to another member before leaving, reset one guest's
  login, and merge two members without changing anyone's balance (ABA-650, ABA-651,
  ABA-657).
- **Count my share in my budget**: your share of each group expense can be added to one
  of your accounts, so budgets and analytics show what you consumed (ABA-659, ABA-660,
  ABA-661).
- **Weekly reminders** about an open balance, at most four, switchable in notification
  settings (ABA-653).
- **Offline**, group screens stay readable and block changes until you are back online
  (ABA-648).
- Groups have their own desktop web layout (ABA-646).

**Insights and first run**

- **Month in review**: a monthly Wrapped card deck, with a push on the 1st of the month
  (ABA-641).
- **A new account starts with a bank statement import** and shows a three-month money
  report a minute later (ABA-643).

**Already working before this update** (server-side, live for every app version)

- **Add an expense to a group from Telegram, WhatsApp and Slack** (ABA-658).
- **A large Monefy import commits in one go**, keeps repeated purchases and drops
  transfers between your own accounts (ABA-637).

---

## 1.33.0 - 2026-10-01

**Shopping list**

- **A price for each item, and running totals.** Enter what an item costs and the list
  adds up the planned and the ticked-off amount as you shop (ABA-622).
- **Scan a shelf price tag** to add a product, or to fill in the name and price of an item
  already on the list (ABA-623). On the web the tag is photographed inside the page, so
  Android browsers no longer lose the photo (ABA-624).

**Accounts and your data**

- **Switching accounts no longer leaves the previous account's figures.** The wallet
  balances and the investment portfolio on the home screen show the new account right
  away, whichever way you switched — from the account menu, a notification or a trip
  (ABA-627, ABA-629).
- **Chat history shows only the current account's conversations** (ABA-626).
- **Saved what-if scenarios are private** to you and to the account they were made in,
  and are cleared from view when you sign out (ABA-626).
- **Pull to refresh always syncs**, even while a background sync is running (ABA-626).
- **Moving an expense to another account** carries its receipt lines' categories across
  too, and the desktop web app can now move an expense (ABA-626).
- **"Can I afford it" in chat says it cannot judge** an amount in a currency with no
  exchange rate, instead of answering as if it were in your own currency (ABA-626).
- **The About screen shows the build number** next to the version (ABA-629).

**Already working before this update** (server-side, live for every app version)

- **A receipt scanned for a payment the app already caught from a bank notification** is
  offered as a merge, even when the bank and the receipt name the shop differently
  (ABA-625).
- **Chat:** asking for a budget for a category now creates one for that category, and
  "how is my food budget" finds it; Belarusian is recognised; confirmations follow the
  app language and expire after 30 minutes; long conversations keep their latest
  messages in view (ABA-626).
- **Stopping a recurring expense stops the whole series** (ABA-626).
- **Restoring a backup brings back receipt items, tags, splits and projects**, and the
  merchant, deposit and debt details; viewers of a shared account can no longer restore
  into it (ABA-626).
- **Year in Review and the wallet no longer count planned purchases** (or, in Year in
  Review, money friends owe you back) as spending; the monthly wallet history follows
  your time zone (ABA-626).
- **Polish borrowed-debt reminders** now read as money you owe (ABA-628).

---

## 1.32.0 - 2026-09-27

**Is your salary keeping up?**

- **Real salary.** A new screen, opened from the Analytics tab, compares how your pay
  grew over the last 12 months with your own inflation. That inflation combines the
  official prices for your country, weighted by what you actually spend on, with your
  scanned receipts for groceries. It shows where prices rose for you, a shareable card,
  and a one-page PDF brief to take into a raise conversation (Pro) (ABA-608, ABA-609).
- **The salary is found in any of your accounts.** Pay received on a personal account
  and moved to a shared family account now counts there too; the family account's
  spending still sets the inflation (ABA-612).
- **Fewer categories left in "Other".** Categories are sorted into price groups more
  accurately, and the settings list the unassigned ones first, biggest spend first,
  with the amount beside each (ABA-617).
- **A suspicious grocery rate from receipts is no longer trusted.** With only a few
  tracked products, one product changing pack size could show groceries rising by a
  third; such a figure now falls back to official prices (ABA-618).
- **Readable price-rise rows on a narrow screen** (ABA-611).

**Adding expenses**

- **Share to AI Budget from any app (Android).** Share a receipt photo, a screenshot
  or a PDF from the gallery, Gmail or a bank app, and it opens straight on the receipt
  confirmation, already filled in. Share several at once and they come one after
  another, "Receipt 2 of 5" (ABA-607).
- **Mark an existing expense as recurring** while editing it, not only when creating
  it (ABA-615). An expense edited offline no longer loses its recurring series when
  it syncs.

**Chat and help**

- **Tap an expense in a chat answer** to open it (ABA-605).
- **Search the Help center** by title or text, with a way into the AI chat when
  nothing matches (ABA-606).

**Chat bots**

- **A weekly voice summary in Telegram, WhatsApp and Slack.** Turn it on with
  `/digest on`: once a week, at the day and hour you choose, a short voice note and
  the same text sum up your everyday spending against a usual week, what you can
  safely spend today, a price rise worth knowing about, what to restock, and your
  salary against your inflation. `/digest now` sends a preview, `/digest off` stops
  it. Rent, utilities and recurring payments are left out of the weekly comparison
  (ABA-610, ABA-614).

**Behind the scenes**

- The technical documentation (API, architecture, setup) was brought up to date with
  the code (ABA-616).

---

## 1.31.0 - 2026-09-26

**Sorting what has no category**

- **Suggest categories for everything uncategorized, in one reviewed pass.** A
  "Sort expenses" banner opens a review where each group of similar expenses gets
  a suggested category: keep it, pick another one, or create a new one. New
  categories are only proposed for at least two expenses and at most five per
  pass, so the list does not sprawl. Works on the phone and the web (ABA-589).
- **The same review for incomes**, behind its own "Sort incomes" banner, told apart
  from the expense one by colour and arrow (ABA-595, ABA-600).
- **The suggestions are stable.** Opening the review twice gives the same answer
  and no longer spends two passes; a merchant you already sorted is filed without
  asking the model (ABA-590).
- **`/categorize` in the Telegram, WhatsApp and Slack bots** runs the same review
  in the chat (ABA-594).
- **A merchant rule can be reapplied to past expenses**, not only to new ones
  (ABA-596), and learned merchant rules now apply when a receipt is scanned
  (ABA-597).
- **Every new account starts with the standard categories**, not only the first
  one created at sign-up; accounts created before that got them once as well.
  Salary and Freelance are income categories (ABA-598, ABA-600, ABA-601).
- **Transfers between your own accounts** counted as income are no longer offered
  for sorting (ABA-604).

**Receipts**

- **A warning before the same receipt is added twice.** Picking a photo or PDF that
  was already saved asks first - before it is read, so no AI request is spent. A new
  photo of a receipt that matches a saved expense (same store, amount and date)
  shows a notice with an "Open" button. The bots warn the same way (ABA-603).
- **Groceries no longer land in an unrelated category.** On an account without a
  fitting category, lines were forced into whatever category shared a word with
  them; the scan now proposes a proper one and the receipt's own category follows
  its lines (ABA-601).
- **Moving a wrongly-scanned expense to another account** also makes the first
  account forget what that receipt taught it about those products (ABA-602).
- **"Extract items" on an existing expense** reads the attached receipt again and
  fills in its line items, and a receipt that duplicates an auto-captured or
  imported expense offers to merge the two (ABA-568).

**AI chat**

- **"Undo" in the chat** reverts the last expense, income, debt, repayment or goal
  change it just made (ABA-586) - including a receipt or a quick command confirmed
  in a bot (ABA-599).
- **Questions about discounts get an answer** ("how much did I save on discounts
  this month?") (ABA-569).

**Shopping and prices**

- **Share a shopping list with someone who does not have the app** through a link
  (ABA-587).
- **Search a product's price history** in Settings and see where it was cheapest
  (ABA-588).
- **Discount and deposit figures in Analytics are tappable** and open the expenses
  behind them (ABA-576).

**Imports**

- **Money Manager and Wallet exports import without manual column mapping**, and a
  file the chosen parser cannot read falls back to automatic detection instead of
  showing an empty preview (ABA-581, ABA-582, ABA-583).

**Fixes**

- **Deleting a category that still has expenses** is refused again in every case;
  a category the server could not match used to slip past the check (ABA-567).
- **The "Without category" filter** found nothing on a device whose category ids
  had diverged from the server's (ABA-575).
- Six defects from a manual acceptance run: shortcuts reacting under the
  categorize dialog, a web share reported as a failure, the shopping-list guest
  page, an untranslated button label, and the price-history dialog's padding and
  close button on desktop (ABA-600).

**Under the hood**

- The AI chat's two largest services were split into focused ones with no change in
  behaviour (ABA-591, ABA-592); a test timer leak fixed (ABA-577).
- Project knowledge moved to a maintained wiki with a lint loop (ABA-578, ABA-579,
  ABA-584).
- Marketing site: 36 new blog articles in 9 languages, DE/NL localisation and
  typo passes, localized `llms.txt`, an image sitemap, fixed over-long titles, and a
  directory badge (ABA-570 - ABA-574, ABA-580).

---

## 1.30.0 - 2026-09-17

**Categories that stay where you put them**

- **A category you assign now actually reaches the server.** The app sends a
  category by its own id, and an id the server could not recognise was written
  as "no category" - erasing what the row already had. On one real account that
  silently stripped the category from 31 imported expenses, 7 182,13 zl of a
  single month, while the phone went on showing them categorised. An
  unrecognised id is now left alone instead of overwriting anything, and the
  server also matches the app's own id, so offline-first edits land (ABA-566).
- **A budget for a category no longer falls to zero.** It showed the right
  figure when created and dropped to 0,00 after a pull-to-refresh, because the
  budget's category came back from the server under a different id than the one
  the expenses carried. The two are now reconciled on the next sync (ABA-566).
- **Category edits survive a restart.** An edit was saved only after the server
  replied, so on a category that existed only on the device it was lost on the
  next launch (ABA-560).
- **Renaming a category to a name that is already taken** now says so, instead
  of failing with an error that explained nothing (ABA-565).
- **Fixed:** in the new-budget form the amount field sat below the mode switch,
  so the "Amount" label captioned a lone currency chip and the field you type in
  had no label at all (ABA-566).

**Budgets**

- **A budget updates as soon as you add an expense**, including an expense filed
  under a brand-new category.

**Expenses**

- **New "Without category" filter** in the expenses category picker, so the
  entries still waiting to be sorted are one tap away (ABA-562).

**Receipts**

- **A discount line is no longer lost.** A Lidl receipt with "RABAT 50%" dropped
  that line and misread two prices, and the re-read that is supposed to catch a
  receipt that does not add up did not catch it (ABA-557).
- **A per-item discount is no longer spread across the whole basket** when a
  receipt is split, so a friend is charged for their own discounted item rather
  than a share of everyone's discount (ABA-556).

**Account**

- **You stay signed in for longer.** Refreshing a session now issues a fresh
  refresh token as well, so an active user is not signed out on a fixed
  schedule (ABA-563).

**Under the hood**

- Android installs are attributed through the Play Install Referrer, so a signup
  that started from a link is no longer recorded as "direct" (ABA-553).
- A column added to the schema without its migration broke every expense read in
  production until the migration was written and applied (ABA-558).
- Income category lookups matched names across *every* account and accepted any
  account's id - two cross-account defects found while fixing ABA-566.

---

## 1.29.0 - 2026-09-14

**Splitting a receipt line in any proportion you like**

- **You can now set who pays how much on a single line.** Tap a line, tap the
  people who had it, and an editor appears underneath: type each person's part
  as a percentage or as money. Previously a line could only ever be given to
  someone in full, or divided equally between everyone on it (ABA-550).
- **Taking a share yourself is one tap.** Your own chip sits alongside your
  friends' — tap it and the line divides equally between you and them. Tap it
  again to give the whole line back to them. A line does not have to be handed
  over completely: put a friend on 60% and the remaining 40% is simply yours
  (ABA-552).
- **A discounted receipt no longer overcharges your friends.** Line prices on a
  receipt are printed before a basket discount, so a friend was being asked for
  the pre-discount price of their items while the payer quietly absorbed the
  whole discount. On one real receipt that was 29.24 instead of 21.44 - 36% too
  much. Everyone's share is now worked out from what was actually paid
  (ABA-549).
- **Fixed:** the share editor showed a line adding up to 200% before it had been
  touched - your own row reported the whole line while the rows above it already
  showed an equal split (ABA-551).
- **A disputed line can be fixed in place.** When a friend flags a line that was
  not theirs, the claimants can be corrected directly instead of cancelling the
  whole split and starting again (ABA-546).

**Shopping list**

- **Save a list as a reusable template** - your weekly staples become one tap
  instead of being retyped (ABA-548).
- **Receipts scanned through the Telegram, WhatsApp and Slack bots** now tick
  items off the shopping list too, which previously only worked in the app
  (ABA-545).
- **Renamed products are recognised.** Auto-check-off now follows a product
  rename instead of matching only the raw text printed on the receipt
  (ABA-547).

**Site**

- New directory badges in the footer of the landing, blog and help sites; the
  badge row became two rows so they stay legible (ABA-543, ABA-544).

---

## 1.28.0 - 2026-09-13

**Splitting a receipt by item now actually works**

- **The feature announced in 1.27.0 was unreachable.** Assigning one line to
  several people shipped in that build, but the split screen never offered
  item-level assignment at all: it requires every line of the receipt to have
  round-tripped through the server, and a receipt scanned on the phone wrote
  its lines locally under client-side ids that nothing ever replaced. The
  screen silently fell back to an equal split, on every receipt, on the device
  that scanned it — which is why the previous release appeared to change
  nothing (ABA-542).
- **Receipts already on the phone repair themselves.** The lines are re-read
  from the server the moment a receipt's split screen is opened, so nothing has
  to be rescanned and no old receipt is stranded. A freshly scanned one is
  splittable immediately, because the ids the server assigns are now taken
  straight from its reply (ABA-542).
- **Edits to a receipt's lines now reach the server.** Changing a line after
  saving used to be local to one device — invisible to the server, to a second
  device, and to the split. It had to be fixed in the same change: once the app
  re-reads the server's copy, an unsent edit would have been visibly undone
  (ABA-542).

**A guest can say a line wasn't theirs**

- **Opening a split link now offers a way to flag it.** A friend can mark a
  single line they weren't part of, or their whole share, instead of having to
  message you about it. The flag shows up in the app, and you mark it resolved
  once you have sorted it out — to actually change who owes what, the split is
  cancelled and recreated (ABA-540).

**Under the hood**

- Three large files were split into focused modules — the anomaly detectors,
  the budget store, and the desktop transactions dialog dispatch (ABA-536,
  ABA-537, ABA-538). No behaviour change.

---

## 1.27.0 - 2026-09-13

**One receipt item can be shared between several people**

- **Tap an item, then tap everyone who had it.** Until now a line could go to
  exactly one person, so a bottle of wine shared by the table had nowhere to
  go — you had to hand it to someone and settle the difference yourself. A
  shared line is now divided equally between its claimants, their chips show a
  checkmark while the line is selected, and tapping someone again takes them
  off. Anything you never assign still stays as your own share (ABA-535).
- **Each friend's link now shows their own share of every line, not its full
  price.** A 60 zł bottle split three ways reads as 20 zł on each friend's
  page, marked as shared, so the lines always add up to exactly the amount
  they are being asked for rather than to something larger. The arithmetic is
  done in whole cents against the amount already stored for that friend, so
  the lines cannot disagree with the total by a rounding cent (ABA-535).
- **Your friend can open the receipt itself from their link.** If you scanned
  the bill, the page carries a link to the photo or PDF, so they can check what
  they are paying for instead of taking your figures on trust. It is deliberate
  that this shows the whole bill, other people's lines included — everyone on a
  split sat at the same table (ABA-535).

**Fixed: the QR code for a bill split opened an error page**

- **Every scanned code failed.** The QR opened a page reading "Cannot GET" with
  an error code instead of the list of names. The payer never opens their own
  link, so nothing surfaced it until someone outside the app scanned one. Codes
  you had already shown people work now too — nothing needs re-creating
  (ABA-534).

**Smaller things**

- **A bill you pay every month can be marked as recurring from the alert that
  spots it.** One tap turns it into a fixed cost, so it stops being treated as
  ordinary day-to-day spending in your forecast, and the app starts carrying it
  forward on its own (ABA-532).
- **Shopping list items tick themselves off when you scan a receipt containing
  them.** An Undo sits in the same message, and it can be switched off in
  Settings → Data (ABA-531).
- **In a browser, the transactions screen has keyboard shortcuts.** `/` focuses
  search, `n` adds a transaction, arrow keys walk the rows, and `?` lists the
  rest (ABA-533).
- **"What's New" is now written in all nine languages** rather than English for
  everyone (ABA-530).

---

## 1.26.0 - 2026-09-10

**Budgets now count a receipt's category split**

- **A scanned receipt split across categories now counts toward each of those
  categories' budgets, in proportion.** A 240 zł supermarket trip that breaks
  into 180 groceries, 35 household and 25 bottle deposit used to put the whole
  240 against the groceries budget and nothing against the other two — so a
  budget on a category that only ever appears inside receipts sat at zero,
  while the groceries budget quietly absorbed the household items and the
  deposit. Those are the same defect seen from two sides, and both are fixed:
  each budget now sees its own share. It applies to receipts you already
  scanned, so existing budgets correct themselves with nothing to rescan.
  Budget alerts, the history chart and the AI chat all read the same figures,
  and the Budgets screen finally agrees with the Analytics tab about the same
  category (ABA-529).
- **Two smaller counting errors went with it.** On the server, budgets were
  counting the IOU rows created when you split a bill with friends, and
  counting planned expenses from approved purchase requests. The phone
  excluded both; now both do (ABA-529).

**Ask the chat what you have paid in deposits**

- **"How much have I paid in kaucja?"** is now a question the assistant can
  answer, in whichever of the nine languages you ask it — Pfand, statiegeld,
  consigne, залог за тару. It reads the deposit printed on your receipts
  rather than guessing from a category, so it works even on trips where the
  receipt produced no category split at all, and it reports what you have
  paid, never what might be refundable — returned packaging is not something
  the app tracks (ABA-516).

**Rename, delete and pin a conversation in AI chat**

- **Every AI chat conversation can now be renamed, deleted, or pinned to the
  top of your list.** Long-press a conversation in the history sheet, or tap
  its new **⋯** menu, for all three — the desktop conversation list gets the
  same menu, opened by hover or right-click. A pin is personal: it only
  reorders the list for you, and you can pin a shared conversation someone
  else started without moving it for them. Deleting a shared conversation
  removes it for every member with no undo, so it carries its own warning
  before you can confirm. A pinned conversation now leads with a pin icon in
  place of the ordinary chat-bubble one (ABA-514).
- **Sharing is easier to tell at a glance.** On desktop, a conversation's
  Private/Shared control is now two always-visible buttons instead of one
  toggle. On the phone, a small swap arrow appears on the sharing pill
  whenever the conversation can actually be switched between the two
  (ABA-514).

**A real desktop layout for the web app**

At window widths of 1024px and up, `app.ai-budget.pl` now lays itself out for
a mouse and a keyboard instead of stretching the phone screen across a wide
window. Nothing changes below that width, and nothing changes on the phone.

- **Transactions** got a proper desktop table: a filter panel with live
  counts down the side, rows grouped by day with a subtotal, multi-select,
  and a row menu reachable by keyboard as well as mouse. Creating or editing
  an expense or income, and opening a map pin, now happens in a dialog
  instead of a new screen, picking a merchant offers the full list instead
  of six chips, and the browser's own alert boxes were replaced with the
  app's own dialogs (ABA-499, ABA-500).
- **Analytics** reflows into a grid of breakdown cards, and drilling into a
  category or opening Spending Story now opens as a dialog instead of
  navigating away (ABA-501, ABA-502). Also fixed there, and already live for
  every installed build regardless of platform: opening a month and drilling
  in could label the result with the wrong month — the figures were always
  correct, only the label read the server's clock instead of yours
  (ABA-503).
- **Budgets** got the same desktop treatment: a wide layout, with create and
  detail as dialogs, and the list now waits for the server to answer before
  showing "no budgets yet" — the local check alone always reads empty on web
  (ABA-504).
- **The dashboard** became a focus column plus fixed side rails instead of
  two stretched-out columns, and a first-time web user now opens it into a
  first-run checklist and an "attention" list that resolves in place, rather
  than nine empty cards (ABA-505, ABA-507). Its side rail also carries the
  shortcuts the desktop layout had dropped — currency exchange, the
  converter, transfers, subscriptions, the shopping list and purchase
  requests — governed by the same Settings → Widgets list as the phone. The
  converter had been reachable from nowhere at all on desktop (ABA-517).
- **Settings** became a two-pane layout — every settings screen listed on the
  left, the one you have open on the right — built out over four waves
  until the whole section lived there (ABA-508, ABA-510, ABA-511, ABA-512).
- **Chat** grew a conversation list down the side and a reading column sized
  for the answer it is carrying rather than the width of the window
  (ABA-513).

**Fixed**

- **A single large payment made the budget forecast predict a month you
  were never going to have.** Paying rent on the 8th made the projection
  treat it as your daily habit and re-spend it for every remaining day:
  on a real 8000 zł monthly budget, one 4374 zł rent payment produced
  "projected to exceed by 10 383 zł". The forecast now leaves the single
  largest day out of the rate while still counting its money as spent — on
  that same month, the overage falls from 10 383 zł to 1 913 zł. The sign
  was always right; only the size was fiction. It declines to predict at all
  in the first few days of a period, where there is nothing to extrapolate
  from (ABA-523).
- **Signing out and back in could leave the app looking empty.** Coming
  back within half a minute, the app concluded it had just synced and
  skipped fetching anything, so the dashboard showed no transactions on an
  account full of them (ABA-520). Separately, signing out forgot which
  account you had open and dropped you back into your default one, and a
  single failed request at startup could leave every category reading
  "Uncategorized" for the rest of the session (ABA-519).
- **Switching accounts, or signing out, could leave a previous account's —
  or a previous person's — figures on screen.** The home screen's
  Safe-to-Spend figure and the Inflation Shield's price data could each
  survive an account switch or a sign-out instead of being cleared and
  refetched. Your AI chat history had the same defect and is fixed the same
  way (ABA-513).
- **Recording your voice for an expense or income and leaving the screen
  mid-recording could leave the microphone open.** Cancelling or navigating
  away now always releases it (ABA-507).
- **A link from an app-directory listing could quietly claim your referral
  code.** This turned up on PeerPush's own listing link: it carries its own
  `ref` parameter, which could fill in an unrelated code when you registered
  — and since the first code seen wins, could have blocked a friend's real
  invite from ever applying. Registering through a directory link no longer
  touches your referral code (ABA-494).
- On the web build: the selected account no longer resets to the first one
  on a page refresh, including when the account list itself fails to load
  (ABA-498, ABA-506).
- On the web build: the wallet total could be confidently wrong rather than
  merely missing — it was rebuilt locally from four separate sources, and on
  the browser, where there is no local database, it was summed before most
  of them had arrived. It now comes from the server, which already knows the
  answer. The monthly budget card could also vanish entirely after one
  failed request at startup and never come back (ABA-518).
- On the web build: the dashboard no longer presents figures it has not
  loaded yet as fact. It was reporting a financial health score of "Great,
  100", a budget at 0% used and a net profit of zero while the data was
  still in flight; those now show a dash until the numbers are real, and the
  activity bar reflects everything still loading (ABA-521).

**Under the hood**

Work with no visible change, listed for completeness: acquisition links now
also read the standard `utm_` tags most directories and ad networks already
use, so they stop counting as direct traffic (ABA-492); the shared marketing
footer picked up a second directory badge, from PeerPush, beside Startup
Fame (ABA-493); the Samsung Galaxy Store rollout was documented (ABA-495);
the income detail screen was split into smaller files with no behaviour
change (ABA-496); and the web build gained first-party product telemetry,
with no admin-facing surface yet (ABA-497).

Since then: the desktop analytics screen was split out of a 1,491-line file
into its nine components, with no behaviour change (ABA-515); the reverse
proxy's rate limit was raised and taught to answer with proper CORS headers,
after it turned out to be throttling the web app's own cold start invisibly
— the browser could only report it as a generic network failure, which is
why the same symptom had been investigated three times (ABA-522); and the
marketing footer gained four more directory badges, one of which needed its
artwork self-hosted after the directory refused to serve it to our pages,
and another of which was pointed at the real listing once it turned out the
directory had stored our own URL malformed (ABA-524, ABA-525, ABA-526,
ABA-527, ABA-528).

---

## 1.25.0 - 2026-09-04

**Asking for a referral at the one moment it is earned**

- **After a friend pays you back for their share, the app offers to invite
  them.** Nothing in the app had ever asked anyone to use the referral link — a
  row in Settings is not an ask — so a working referral loop produced almost
  nothing. The offer appears on the bill-split screen only once a friend has
  actually paid you through the page you sent them: at that point the app has
  demonstrably worked for both of you and they already know what it is. It is an
  inline card, never a pop-up, at most one offer every 60 days, and it goes quiet
  for good after two dismissals (ABA-489).

**Fixed**

- **The Wallet screen's layout no longer breaks if you have several accounts.**
  The rate-alerts entry added in the previous release was a fourth button in a
  row built for three, so it wrapped onto its own line, stretched across the
  screen and covered the start of the exchange history. It is now its own row
  under the buttons (ABA-492).

**Under the hood**

Work with no visible change, listed for completeness: two marketing-site
articles retargeted at the searches they already earn impressions for
(ABA-490, ABA-491).

---

## 1.24.0 - 2026-09-03

**Invitations that actually carry a link**

- **Your invite now contains a link, and it is written in your language.**
  Sharing your referral code used to send an English sentence with a bare
  six-character code and nothing else, so the friend had to find the app on
  their own and then remember to type the code into a field they had never
  seen. The message is now in whatever language you use the app in, and it
  carries a link that fills the code in for them. The code is still printed in
  the text, because a friend who installs from Google Play instead of opening
  the link needs to type it (ABA-486).
- **The page you send when splitting a bill now leads somewhere.** At the
  bottom of a friend's payment page there was a link for iPhone users that had
  never worked — it pointed at an App Store entry that does not exist. It now
  offers the browser version, which works on every phone, with Google Play
  alongside it (ABA-487).
- **Rate alerts have their own screen.** They used to be visible only inside the
  add-exchange form, and only for the currency pair selected there, so an alert
  on any other pair was unreachable and one that had already fired was invisible
  in the app entirely. Wallet now has a "Rate alerts" entry listing every alert
  you have, waiting or already triggered, with the rate it fired at (ABA-484).
- **The web version can be added to your home screen.** Open it in a browser and
  install it, and it launches with its own icon and no address bar. On iPhone
  this is the closest thing to an app icon until a native iOS version exists. It
  still needs an internet connection (ABA-488).
- **The app may ask you to rate it** — after you finish scanning a receipt, or
  share your year in review. At most once per app version, and never more often
  than every three months (ABA-485).

---

## 1.23.1 - 2026-09-03

**A sheet whose buttons you could not reach**

- **Fixed: the buttons at the bottom of a pop-up sheet sat under the system
  navigation bar.** On a phone with three-button navigation the bottom row of a
  sheet was covered by the navigation bar, so it could not be tapped at all —
  the "What's New" note was the plainest case, with both of its buttons
  unreachable. Eight sheets shared the fault and all of them now leave room for
  the navigation bar: What's New, the Safe-to-Spend breakdown, the chat-history
  picker, the receipt line-category picker, the bill-split QR sheet, the
  new-category form, the add-to-goal form and the upgrade screen (ABA-483).

---

## 1.23.0 - 2026-09-03

**Fixing what the receipt scanner got wrong**

- **Scanned lines are editable before you save.** Correct a price the scanner
  misread, rename a line, delete one it invented, or add one it missed — every
  line is now shown (no more "+N more items" cut-off), each row opens in place,
  and the category split is recalculated from your corrections. Until now the
  only way to fix a wrong line was to save the expense and re-enter it by hand
  (ABA-481).
- **The same corrections work in the bots.** In Telegram, WhatsApp and Slack tap
  **Items** and send corrections as text, one per message — the price of a line,
  a rename, a deletion, a new line, or the receipt total. Before this, a
  bot-scanned receipt saved whatever the model read and only the date could be
  changed (ABA-482).
- **Scanning a stack of receipts.** A counter shows how many you have scanned in
  this session, with a brief note every fifteen. It never blocks anything
  (ABA-480).

**Currency rate alerts**

- **"Tell me when EUR/PLN hits 4.35".** Set a target for a currency pair on the
  Exchange screen and get a notification when the live rate reaches it. The rate
  is checked hourly on the server, so it works with the app closed; each alert
  fires once and then stops, you can keep up to twenty, and they are personal to
  you — nobody else in a shared account sees them (ABA-474). Triggered alerts are
  cleaned out of the history automatically (ABA-476).

**Transfers between accounts**

- **Correcting which account the money went to now works.** Opening a transfer
  from the receiving account and pointing it somewhere else used to be refused by
  the server, and the app said nothing — the edit looked saved and then quietly
  reverted on the next refresh, with the money never arriving. It now applies,
  and the linked income moves with it (ABA-472).
- **Shared accounts see each other's transfers.** A transfer touching a shared
  account is now listed for every member, whoever recorded it — the account's
  balance always counted it, so the list and the balance no longer disagree. Any
  member who could have made the transfer can also correct or delete it (ABA-473).
- **Recording, editing and deleting a transfer works offline** and is sent when
  you are back online. A change the server refuses is reported instead of being
  silently rolled back on the next refresh (ABA-473).

**Under the hood**

Work with no visible change, listed for completeness: documentation for the rate
alerts plus corrections to the account-transfer API reference (ABA-475), three
oversized screens split into focused modules — the new-expense form (ABA-477),
the products screen (ABA-478) and the transfer-detail screen (ABA-479) — and two
new articles on the marketing site.

---

## 1.22.0 - 2026-09-01

**Splitting a bill with the people standing next to you**

- **One QR code instead of five separate links.** Split a receipt and the app now
  shows a single QR code everyone at the table can scan. Each person picks their
  own name from a list, confirms it is them, and lands on their own share with
  the payment link already there — no messaging anyone, no copying links one at a
  time. The QR shows names only, never an amount or who has paid, and sending
  individual links still works for anyone who is not in the room (ABA-471).

**Finding what the app already does**

- **A one-time note about a feature you probably have not found.** The app has
  quietly gained a lot — Safe-to-Spend, the Inflation Shield, your personal
  inflation index, Financial Wrapped, the receipt price check — and nothing ever
  told you. You will now see a single dismissible card about one of them: one at
  a time, never a digest of everything you missed, and never before you have
  added your first transaction. The full list is in Settings whenever you want to
  browse it (ABA-470).

**Under the hood**

Work with no visible change, listed for completeness: the currency-conversion
helper that had been copied into five separate services is now one (ABA-466), and
four oversized files were split into focused modules — the sign-in store
(ABA-467), the sync service (ABA-468), the transfer screen (ABA-469) and the
home-screen widget switch.

---

## 1.21.0 - 2026-08-31

**A new phone signs you in by itself**

- **Move to a new Android phone and the app is already signed in.** Set the new
  device up from a backup of the old one and the app restores your session on
  first launch, with nothing to type. It works on Android only, only for a
  device genuinely restored from a backup rather than set up fresh, and if you
  use end-to-end encryption you still enter your passphrase — that protects
  your data, and signing in does not unlock it (ABA-464, ABA-465).

**Scanning and receipts**

- **Scanning a receipt uses a fraction of the memory it used to.** The app was
  sending the camera's full-resolution photo, several megabytes of it, and
  holding two more copies in memory while it did — enough to make the whole app
  sluggish on a modest phone mid-scan. It now shrinks the photo first, which
  also makes the scan start faster (ABA-463).
- **Bacon is no longer filed under "deposit".** Once a receipt had taught the
  app a bottle-deposit category, that category was offered for ordinary
  groceries too, and the app then learned the mistake and repeated it on every
  later receipt from the same shop (ABA-451).

**Things that were only working on your phone**

- **Investments, projects, debts and budgets now load on the web app.** They
  were addressed by the wrong identifier, so the server quietly found nothing.
  Your phone hid the problem by answering from its own copy; the web app, which
  has no local copy, showed you an empty screen (ABA-454).
- **A chat-bot conversation survives a server restart.** A half-finished
  confirmation in the Telegram bot — a receipt waiting to be saved, a date
  being edited — was being held in memory and thrown away on every deploy
  (ABA-460).

**Under the hood**

Work with no visible change, listed for completeness: the admin gained an
acquisition dashboard for signup attribution (ABA-452); the daily reminder jobs
now page through their tables instead of loading them whole (ABA-457); the
Telegram bot's handlers are registered properly with the framework (ABA-453);
duplicated logic was merged in three places (ABA-455, ABA-456, ABA-462); a
duplicated geocoding service that silently split its own rate limit was made
one (ABA-458); background failures are now logged instead of swallowed
(ABA-461); and the cost of a corrective receipt re-read is tracked as its own
line (ABA-459).

---

## 1.20.0 - 2026-08-28

**Receipts that add up**

- **The category split on a scanned receipt now actually appears.** It was refusing far more often than it should have, for four separate reasons, all of them fixed: a bottle-and-can deposit printed below the goods total was never accounted for; a discount the receipt's line prices had *already* had taken off was subtracted a second time (on one receipt the app had read the VAT line as a discount); the learned product rules were keyed on a name the model reinvents on every scan, so the same shop taught contradictory rules and never got cheaper; and a single bad reading of the line column killed the whole split (ABA-440, ABA-441, ABA-442, ABA-449).
- **Bottle and can deposits get their own category.** Polish `kaucja` is printed in its own block below the goods total and is never a line item, yet you pay it — on one receipt 4.50 of deposits was 1.9% of the total. It is now tracked separately, named in the account owner's language, and the figure is saved even when the rest of the receipt does not reconcile (ABA-440, ABA-444).
- **A receipt that does not add up is read a second time.** Extraction is not reproducible: the same receipt, the same request, three different answers. When the arithmetic says a reading is wrong, the app asks once more and keeps whichever reading matches the receipt's own printed totals — so a scan can only be rescued, never made worse (ABA-442).
- **The assistant can answer about a category that only exists inside a split.** Ask what you spent on alcohol and it now counts the alcohol line of a supermarket receipt, instead of answering "nothing" while the Analytics tab shows a figure (ABA-446).
- Category splits show up on the web app and on a freshly reinstalled phone, not only on the device that scanned the receipt (ABA-445).

**Buttons you can see**

- **The actions in the top bar were invisible.** Orange icons were being drawn on the orange header — a contrast ratio of 1.0:1. This affected nine actions across eight screens: add a goal, edit or delete a project, delete a goal, exchange and transfer history, the shopping-list map, and "mark all read" in alerts. On the shopping list it hid a button that deletes every ticked item (ABA-450).
- **The shopping list's bottom bar no longer overlaps itself.** In Polish the "compare prices" icon spilled across the neighbouring button's border and its label wrapped onto two lines. The bar now moves the compare and map buttons onto their own row when the language needs the space (ABA-450).
- The shopping list's screen title is no longer cut to `Lista zaku...`, and the list name is no longer printed twice (ABA-450).

---

## 1.19.0 - 2026-08-27

**1.18.0 never reached the stores.** Its submit was rejected by Google Play over a
foreground-service declaration, so if you are updating from 1.17.x this release
carries 1.18.0's work as well - automatic receipt category splits, one-tap import
from other budgeting apps, and the first-run start screen. The store-arrival card
and shopping mode announced in 1.18.0's notes are **held back** and are not part of
this release (ABA-438).

**Reports work the way the dates say they do**

- **The period you pick is the period you get.** Every boundary was built through UTC, so on our timezone "this month" started on the last day of the previous one and "this year" on 31 December. "Last quarter" meant roughly three and a half months rather than a quarter. Both are fixed, and the resolved range is now printed under the chips so a label can never quietly disagree with the file (ABA-409).
- **Pick a specific month or an arbitrary range.** A 24-month picker sits beside the presets, plus a free date pair (ABA-409).
- **Exporting from Analytics keeps the period you were looking at.** Paging back to June and exporting used to produce the current month (ABA-411).
- **Report export works on the web app.** It threw an error and produced nothing - which also meant backup creation was broken on the web by the same line. Generate now saves the file rather than opening a "Share with..." sheet; sharing stays on the report's own row (ABA-412).
- **The PDF stopped overlapping itself and blending currencies.** A long merchant name printed its second line on top of the next row. Amounts in different currencies were added together as if they were the same money; every figure is now converted to your display currency, with transaction rows keeping their own currency and a note saying so (ABA-413).
- Reports in all three formats, and backup export and restore, are free. Only scheduled e-mail delivery is paid - the in-app monthly digest is not.

**Money you hold, shown**

- **The wallet shows every currency your account actually holds.** It used to show only currencies someone had explicitly set a starting balance for, so an account with real income in a second currency simply did not display it. A currency you have hidden stays hidden (ABA-431).
- **An income's currency can be corrected.** The amount is relabelled, never converted - the same rule expenses already followed (ABA-428).

**Fixes**

- Renaming or deleting a tag you had just created, before it had synced, updated the wrong row or nothing at all (ABA-419).
- Budget and category changes queued for sync were silently reported as saved while being discarded. They now fail loudly instead (ABA-423).

**Admin**

- **Tiers granted by hand no longer count as revenue.** Every MRR figure counted admin-granted Pro and Business subscriptions as paying customers, reporting revenue that does not exist. Grants are now identified and excluded everywhere, they are labelled in the users table, and both legacy calculations were corrected while fixing it - a stale hardcoded Pro price and an ignored yearly interval (ABA-433).

---

## 1.18.0 - 2026-08-14

**A scanned receipt no longer lands as one lump**

- **A supermarket trip is split across categories automatically.** A 240 zl shop used to arrive as a single "Groceries" expense. Now the lines of the receipt itself are read and the amount is divided the way you actually spent it - 180 groceries, 35 household, 25 alcohol. The split shows on the scan screen before you save, and tapping any line lets you move it to a different category (ABA-398).
- **It learns as you correct it.** Every line you reassign teaches your account, so the same product on your next receipt is sorted without asking anyone. That is also why it costs nothing to run once you have shopped a few times.
- **If your categories don't fit, it says so and offers new ones.** A receipt full of whisky, tulips and shower gel has nowhere to go in an account that only has "Food & Dining" - so alongside the split you now get up to three suggested new categories, named in your language. Nothing is created until you press Save; a scan you abandon leaves your categories exactly as it found them (ABA-402).
- **When the lines don't add up to the total, no split is made.** Refusing is the honest answer - spreading an unexplained difference across your categories would be worse than leaving the receipt whole.
- Category spending in Analytics counts these splits, including the three-month average it compares against, so a split month isn't measured against unsplit history. Budgets deliberately keep reading the expense's own single category, exactly as they already do for splits you make by hand.
- The Telegram, WhatsApp and Slack bots report the split in their reply to a scanned photo.

**Moving in from another budgeting app**

- **Exports from Monefy, Wallet by BudgetBakers and Money Manager (1Money) import in one tap.** Settings -> Import transactions -> "Moving from another app?". These files could already be read, but now each format is understood properly: no guessing, and the categories you built up in your old app come across as your categories here rather than being re-derived from shop names (ABA-401).
- Categories from the export are created for you, and a name that differs only in capitalisation won't produce a duplicate.

**A first screen instead of an empty dashboard**

- **A new account now opens on "Where would you like to start?"** - scan a receipt, say it out loud, type it in, or import a statement - instead of a dashboard with nothing on it. It appears once, and never for an account that already has transactions (ABA-403).

**Knowing where you are**

- **A card appears on your home screen when you're in a shop you've bought from before**, listing what's still unticked on your shopping list and what you can safely spend today. It needs "Attach location to new expenses" turned on in Settings -> Data, and it recognises a shop from your own scanned receipts - two visits are enough (ABA-404).
- **Shopping mode tells you even with the app closed.** Press "I'm going shopping" on your shopping list and you'll get a notification when you reach a known shop, and one more on the way out if something is still unticked - then it switches itself off. Android only. It runs only while you have switched it on, and shows a notification for the whole time it does (ABA-408).
- Your shops are learned only from receipts you scanned, bank notifications and bot photos - never from expenses you typed or dictated, whose location is wherever you happened to be sitting.

**Fixes**

- Creating a category that already existed returned an error instead of simply using the one you had. It could be hit from the app, from AI chat and from all three bots (ABA-392).
- On the web app, choosing a PDF receipt could hide the file you wanted in the picker.

---

## 1.17.2 — 2026-08-10

**Fixes**
- **Fixed: choosing a file left the import screen looking dead.** Reading a statement we don't recognise takes a while — around half a minute the first time, because the format has to be worked out and then checked against what you already have. Nothing on screen said so, so the obvious conclusion was that the tap hadn't registered. The bank list is now replaced by "Reading your statement…" while it works, which also stops a second tap starting a second read.
- **Fixed: undoing an import made the same file un-importable.** Rows from an undone import were still counted as transactions you already had, so re-importing that file came back with almost every row ticked off as a duplicate and nothing left to import. Undo and re-import now work as a pair. *Shipped server-side — it took effect for everyone without an app update.*

---

## 1.17.1 — 2026-08-10

**Fixes**
- **Fixed: the new import-from-any-bank could not be reached.** Every row under Settings -> Import transactions named a specific bank, and choosing one told the server to use that bank's parser — so a statement from a bank we have no parser for was still routed into one, and the AI path introduced in 1.17.0 never ran. Import now leads with **Detect automatically (any bank)**, which is the row to use when your bank isn't listed. It is also the better default for a listed bank: a recognised format still uses its own parser (ABA-390, ABA-391).
- The same gap had made the older "pick your bank from a list" fallback screen unreachable as well; it works again.

1.17.0 shipped the feature itself but not a way to open it, so if you never saw the new import, this is why.

---

## 1.17.0 — 2026-08-10

**Import from any bank**
- **A statement we don't recognise can now be imported anyway.** Until now, import worked only for the handful of banks we had written a parser for; everyone else landed in a column mapper most people never finished. Now, when the format is unfamiliar, AI works out which column holds the date, the amount and the description, and your device does the rest (ABA-390, ABA-391).
- **You are asked once per account before anything is sent**, and the screen states exactly what goes: the header row plus a few example rows from your file, or the first lines of text from a PDF. You can always map the columns yourself instead.
- **You can see and fix what it matched.** The preview shows which column it used for each field — tap to correct one without re-mapping the whole file. It can get a column wrong, which is exactly why it is shown.
- **Spreadsheet (XLSX) statements are now accepted**, not just CSV and PDF.
- **If the statement has no currency column**, every row is read in your own currency and the preview says so — and lets you change it before importing.
- **Reading PDF statements with AI requires Pro.** CSV and spreadsheet import is free.
- After a PDF, the preview says whether it could confirm that every transaction was found. Most statements print no closing balance to check against, so this note is normal rather than a problem — it is a prompt to glance over the list.
- **Fixed: Revolut CSV exports were never detected automatically.** You had to pick Revolut from the list by hand; the format is now recognised on its own (ABA-390).
- **Fixed: after picking your bank from the list, nothing was ticked** and the Import button stayed disabled until you tapped every row (ABA-391).

**Transfers between accounts**
- **Both balances are now shown while you set up a transfer**, along with an `Available` line and a `Max` button for the currency you are typing in (ABA-388).
- **Frequent routes appear as chips** — the account pairs you move money between most often, each with its balance.
- **A date field**, so a transfer made yesterday is not recorded as today.
- **An existing transfer's accounts can be changed**, not only its amount.
- Going over the balance shows a warning but never blocks you: an account whose starting balance was never set looks emptier than it is.

**Internal**
- Fixed the admin dashboard showing "Never" under Last Login for users who were clearly active (ABA-389).

---

## 1.16.1 — 2026-08-03

**Fixes**
- **Fixed: the spending audit and the spending story could be shown in the wrong currency.** Both picked the currency of a single transaction — the most recent one for the audit, the largest one for the story — so one small charge in another currency could make a whole zloty account read in dollars, with amounts of different currencies added together. Both now use your display currency (the pill on the home screen) and convert every amount into it first, so the totals actually add up. A report that was already generated in the wrong currency is rebuilt the next time you open it (ABA-386, ABA-387).
- **Fixed: bank notification auto-capture invented expenses.** Any push from a connected bank app that merely contained a number and a currency became an expense — a crypto price alert like "up 5.32% in the past 2 hours, it's now $59,123.45" was booked as a 5.32 USD expense with the merchant "The Past 2 Hours. It's Now". Auto-capture now requires the notification to actually be about money leaving your account, ignores percentages, and skips declined payments, balance updates and rate alerts (ABA-387).
- **Auto-capture now recognises "EUR"** written as a code and not as the € symbol, so card payments from banks outside Poland are captured instead of being silently ignored (ABA-387).

---

## 1.16.0 — 2026-08-02

**Financial month**
- **Your month can now start on payday** — if your salary arrives on the 10th, set your account's financial month to start on the 10th and budgets run from the 10th to the 9th instead of the calendar month. Set it in Settings -> Accounts -> pick an account -> Financial Month. Account owners only, and each account has its own (ABA-383).
- Budgets, their history, their alerts and the AI chat's budget answers all follow the same window, so they agree with each other.
- The change is retroactive and purely a lens: past budget periods regroup to match, but none of your expense or income data is altered. Pick a day that some months don't have, like the 31st, and those months simply start on their last day.
- **Fixed: budget history could skip a month.** Opening a budget's history on the 29th-31st dropped one month and showed the next one twice. This affected everyone, not just people using the new setting (ABA-383).

**Adding transactions**
- **Set the date while adding** — the new expense and new income forms now have a date field. Before, everything was saved as today and you had to open the transaction afterwards to correct the date (ABA-380).
- **Change an expense's currency** — the amount row on an expense is now a value plus a currency chip, so you can relabel a transaction that was recorded in the wrong currency. It relabels; it never converts the amount (ABA-379).
- **Fixed: every date picker was dead in the web app.** Tapping a date field did nothing at all on the web — new expense, new income, goal deadline, trip dates. All of them work now (ABA-381).

**Fixes & reliability**
- **Fixed: saving an account setting on the web emptied your account list** and left you on "Account not found". The same flaw affected creating, deleting and leaving accounts (ABA-385).
- **Accounts are now in Settings.** The accounts screen was reachable only through the account name in the header, which made account settings hard to find at all (ABA-385).
- The home budget card now shows which dates it covers, but only if your account uses a financial month other than the calendar one (ABA-385).
- Product names read from scanned receipts now reach the server intact, so price history and the inflation index group the same product correctly instead of splitting it.
- The AI backfill that tidies up product names now also sees items that never got a name, and matches its answers by product rather than by position in the list — which could previously attach the wrong name to a product.

---

## 1.15.0 — 2026-07-27

**Receipt splitting**
- **Split a bill with friends who don't have the app** — assign each line item on a scanned receipt to whoever had it, or just split the whole thing evenly, and the app creates one private link per friend. They open it, see only their own share and a payment button, and tap "I paid"; you confirm once the money actually arrives, which closes the debt (ABA-376).
- **Get paid back on the spot** — add up to 5 payment methods to your profile. Revolut and PayPal show a ready-to-tap button with the amount already filled in; BLIK shows your number with instructions (it has no cross-bank link); cash and other show whatever details you typed, like an IBAN. Payment details are read the moment a friend opens the link, so updating them later also fixes links you already sent (ABA-376).
- **Split with the same people again in a tap** — names of friends you've split a bill with before are suggested as chips, so you don't have to retype them (ABA-376).

**Receipt price check**
- **Flagged before you leave the register** — after you scan a receipt (in the app, or via the Telegram, WhatsApp, or Slack bot), any line that's more expensive than what you usually pay for that product at that store is called out as worth double-checking — right on the scan screen and in the bot's reply (ABA-373).

**Personalization**
- **Make the app yours with an accent color** — on top of the light/dark theme you can now choose an accent color that recolors buttons, links, the active tab, quick actions and more. Pick from ready-made swatches or dial in any color with a built-in picker (hue, saturation/brightness, or hex). Your choice works in both light and dark mode and is saved to your account, so it follows you across devices (ABA-372).

**Inflation Shield**
- **A heads-up before prices rise** — Inflation Shield now proactively notifies you about the single product most worth stocking up on this month, so you can buy ahead before it gets pricier (ABA-371).

**Fixes & reliability**
- Receipt line items (the individual products on a scanned receipt) now show up correctly in the web app; they could previously appear empty even though the receipt scanned fine (ABA-374).
- The archive-trip screen's confirmation text is now translated in all 8 non-English languages, instead of showing raw English on a destructive, irreversible action (ABA-375).
- Bank-notification auto-capture now correctly reads amounts written with a thousands separator (e.g. "1,234.56"), and tells you when it hit a currency it can't handle instead of silently doing nothing.
- Existing light/dark preferences are preserved on upgrade, and semantic (success/danger) buttons keep their own color regardless of your accent.
- Polished the accent color picker on Android so its buttons clear the navigation bar and the dimmed background covers the full screen (ABA-372).
- Various stability improvements.

**Behind the scenes**
- The mobile app's automated test suite now runs on every change (previously only lint and typecheck did), and several suites that had silently stopped running — or never ran at all — were repaired, along with a stale TypeScript conflict in the admin dashboard.

---

## 1.14.0 — 2026-07-21

**AI chat**
- **Manage your shopping list by chat** — you can now ask the assistant to take things off your shopping list ("I already bought milk, remove it") and to suggest what to restock or what's on a good deal right now (ABA-360).

**Shopping reminders**
- **No more "buy bread" every single morning** — restock reminders now fire once per purchase cycle (and again only after you actually rebuy), and deal alerts once per product per week, instead of repeating daily. A minimum gap between notifications keeps things calm (ABA-350).

**Fixes & reliability**
- Tapping a budget alert notification now reliably opens the right budget, even for a budget you just created (#364).
- Your expenses total now shows your account's own currency instead of always displaying USD (#363).
- The Net Profit chart now shows its below-zero region correctly instead of clipping negative months (ABA-352).
- Fixed a crash that could happen when moving an expense to another account if it collided with an existing item there (ABA-351).

**Behind the scenes**
- Large internal refactors for maintainability: split the oversized expenses service and shopping-list screen into focused pieces, decomposed the app's root layout into small hooks, and extracted a shared share-image component (ABA-368, ABA-352, ABA-351, ABA-353).
- Consolidated the subscription pricing table into a single source of truth so displayed prices can never drift (ABA-350).
- Expanded automated test coverage across wallet, incomes, categories, debts, and the sync engine (ABA-370, ABA-359, ABA-358, ABA-356).
- Marketing-site improvements: PageSpeed/accessibility fixes, spec-compliant `llms.txt`, and a Startup Fame badge (ABA-366, ABA-367).

---

## 1.13.0 — 2026-07-16

**Inflation Shield**
- **Know what's about to get pricier — and stock up first** — the app forecasts prices for the products you buy regularly, straight from your scanned receipts (no AI cost), and tells you what to stock up on now: how many to buy, at which store, and roughly how much you'd save. It also tracks how much it's saved you so far. New home widget, a full screen, and a shareable summary image. You can also just ask the AI chat "what should I stock up on?" (ABA-346).

**Financial Wrapped**
- **Your year in review** — a Spotify-Wrapped-style swipeable card deck built entirely from your own data: total tracked, top merchant, biggest month, top category, receipts scanned, savings, your personal inflation rate, and your tracking streak. Hide amounts before sharing, and share as text or as an image. Free — find it via a banner on the Analytics tab (ABA-336).

**Community Price Map**
- **See where it's cheapest, crowdsourced (Pro)** — search a product to see the cheapest nearby stores and their median prices, built from everyone's anonymized receipts. A store only shows up once enough independent shoppers have confirmed the price, to protect everyone's privacy. Includes a store map (ABA-335).

**AI chat**
- **Search your actual receipts, not just descriptions** — ask "how much did I spend on beer?" and the AI now searches the individual line items on your scanned receipts, tolerant of typos and any language, across your full history (ABA-343).
- Discount lines on receipts (like "Lidl Plus coupon -6.87") are now folded into the receipt's total discount instead of showing up as an odd separate negative item (ABA-343).
- Fix: the assistant no longer wrongly claims "you have no budget" when you only use category-level budgets — it now always checks your real budget status (ABA-344).
- You can now ask the AI chat to add items to your shopping list (ABA-348).

**Expenses**
- **Move an expense to another account** — reassign an expense you added to the wrong account. Its category is matched by name in the new account (or cleared if there's no match); account-specific tags and project links don't carry over since they don't exist in the new account.

**Accounts**
- The account switcher now cleanly groups your accounts into Active, Archived, and Deleted, with one consistent filter on both mobile and web. Archived trips always show up under "Past trips," even if their internal status hadn't caught up yet.

**Shopping list**
- The "add item" button moved to a bottom bar for easier one-handed use (ABA-348).
- Archiving your last shopping list now leaves a clean "create a list" screen instead of the list quietly reappearing later (ABA-348).

**Fixes & reliability**
- Unusual-activity alerts (duplicate charges, price jumps, etc.) now reliably open the expense they're about, even right after you create it; a duplicate/merge alert is automatically cleared once you delete or merge the expense (ABA-339).
- Fixed the net-profit chart clipping and overflowing on the web app.

**Behind the scenes**
- New admin dashboard for investor metrics (cohort retention, activation, honest MRR, churn) with explanatory tooltips (ABA-340, ABA-341); marketing-site SEO improvements and better linking between the blog and help center (ABA-342); expanded technical and in-app help documentation.

---

## 1.12.0 — 2026-07-09

**Smart Shopping List**
- **Shared shopping lists** — create shopping lists that sync across everyone on a shared account, fully offline-first (add items with no signal; they sync when you're back online). Keep several named lists and switch between them; archiving a list on one device no longer risks deleting it on another (ABA-330).
- **Where's it cheapest? (Pro)** — compare your whole basket across the stores you actually shop at, using the prices from your own scanned receipts. See the cheapest store overall (coverage-aware, so a store that's missing half your items can't "win"), the cheapest store per item, and how fresh each price is. With location enabled you also get distance and a "nearby" filter (ABA-330).
- **Store map** — see the stores from a basket comparison on a map, toggling between "cheapest" and "nearby" (ABA-330).
- **Time to restock** — the app learns how often you rebuy staples and suggests adding them back before you run out (ABA-330).
- **Deal alerts** — get notified when a store's recent price for something you buy drops well below its 90-day average (ABA-330).
- Reachable from a home quick action, the Settings hub, a "Plan a shop" button in Analytics, and push deep-links. New notification toggles for restock reminders and deals.

**Home screen**
- **One shopping button** — the near-identical "Shopping" and "Purchase Request" quick actions are merged into a single button that opens a small menu with both, to declutter the strip (ABA-332).

**Maps & location**
- **Search near you** — the location picker's address search now prioritises places near you, and the map opens centred on your current position when you add a location (an existing location still opens on its own pin) (ABA-333).
- **Recent places** — addresses you picked before are remembered and offered first, both in an empty search box and above fresh search results (ABA-333).
- **Now works on the web** — near-me centring and proximity search work in the web app too (your browser asks for location permission once) (ABA-333).
- **Bot-scanned receipts on the map** — receipts you scan through the Telegram / WhatsApp / Slack bots now appear on the expense map, placed from the store address printed on the receipt (ABA-321).

**AI chat**
- **Anyone can share a chat** — any member of a shared account can now make their own conversation shared for the group, not just the account owner (ABA-334).
- Fix: your own sent message no longer occasionally shows up twice on your screen (it always looked correct to the other members) (ABA-334).

**Subscription pricing**
- **Lower Pro pricing** — Pro is now $4.99/month or $29.99/year (down from $9.99 / $95.88), matched across every supported currency, to make upgrading easier. Business is unchanged (ABA-320).

**Fixes & reliability**
- Fixed several crashes and glitches: bank-statement import when a row had already been imported (ABA-313); a rare startup race that could fail the subscription-status check for brand-new users (ABA-314); the AI "re-analyze product names" backfill (ABA-315); and budget creation when the app retried the same offline create (ABA-316).
- Paid users are no longer briefly shown the upgrade paywall right after login while the subscription tier loads.
- An account you've just been invited to now appears immediately after you accept (ABA-309).

**Behind the scenes**
- Operational alerts (new registrations, subscriptions, downtime) now go through a separate ops Telegram bot (ABA-319); the marketing blog gained feature-led articles on the Personal Inflation Index and expense map across all 9 languages (ABA-318); a pre-deploy guard blocks a class of production crash caused by runtime imports of shared utilities (ABA-317).

---

## 1.11.0 — 2026-07-05

**Group Trip Wallet**
- **Split costs on a trip** — a new "Trip" account type for travel groups. Add shared expenses, choose who actually paid and how to split each one (equally, exact amounts, percentages, or shares), and the app tracks who owes whom. When the trip ends, a Settle Up screen shows the minimum set of payments to square up, with one-tap Revolut / PayPal / BLIK payment links; the person who receives a payment confirms it. Invite friends with a link, then archive the trip when everyone is settled (ABA-305).

**Personal Inflation Index**
- **Track your own inflation** — the Analytics tab now shows how the prices you actually pay have changed over time, computed from your scanned receipts (no AI cost). See per-product price history, compare stores cheapest-first, and rename or merge products. Pick a 3 / 6 / 12-month or all-time period (ABA-307).
- **Cleaner product names & accuracy** — an optional "Re-analyze with AI" button regenerates tidy product names from messy receipt text; you can also ignore a product or delete individual price points to keep one-off discounts out of the index (ABA-307, ABA-308).

**Budgets**
- **Per-category budget alerts** — budgets with category limits now warn you when an individual category crosses 50%, 80% or 100% of its allocation, not just when the overall budget does (ABA-306).

**Shared accounts**
- **Invite existing users by search** — invite someone to a shared account by searching their name or email instead of typing the exact address; they get a "My Invitations" tab and a push notification to accept or decline (ABA-309).

**Expense map & location**
- **See where you spent** — expenses can now appear on a map. Scanned receipts are placed automatically from the store address printed on the receipt; you can also attach your current location to expenses you add on the spot (optional, off by default — enable in Settings → Data & Reports), or drop and adjust the pin by hand. The Expenses tab has a new List / Map toggle that respects your current period, category and merchant filters, and each pin opens the expense (ABA-310).
- **Trip map** — trip accounts get a map of where the group's money went (ABA-310).
- **Reliable store lookup** — receipt store addresses now resolve correctly even on receipts that print both the store address and the seller company's head office (common in Poland); the app geocodes the store address only (ABA-311).
- Fix: map pins now show their marker icon (previously a pin could appear without an image).

---

## 1.10.0 — 2026-06-30

**Purchase Requests**
- **Agree on group purchases together** — any member of a shared account can propose a purchase for the group to vote on. All other members get a push notification, tap it to open the request directly, and vote Approve or Reject — including from the Telegram and WhatsApp bots. When the group decides (majority, unanimous, or owner-only — configurable per account), everyone is notified. An approved request can be converted into a planned expense in one tap and marked as purchased once the item arrives (ABA-298).
- **Edit and delete your proposals** — the creator (or account owner) can now edit the title, amount, currency, merchant, and description of a pending request, or delete it entirely before voting is complete (ABA-302).

**Family Feed**
- **See what everyone is spending** — shared accounts now have an activity feed (like Instagram Stories) showing expenses and incomes added by all members, grouped by person and day. Tap any card to open the transaction. React with an emoji (👍 😮 💸 ❤️ 😂 🎉) to comment without words (ABA-299).
- **Family Feed widget** — a compact version of the feed appears on the home screen; tap "View all" for the full feed. Hidden automatically for personal accounts (ABA-299).
- Feed automatically clears events older than the configured retention period (default 5 days, adjustable in the admin panel); rejected purchase requests disappear from the feed immediately; the widget now shows the purchase amount on request cards rather than repeating the status label (ABA-303).

**Bank notification fixes (Android)**
- Five fixes for the notification auto-capture feature: PKO BP card-debit messages ("Obciążenie kartą") now parse correctly; captured events from the Kotlin service now reliably reach JavaScript under React Native's New Architecture; startup race conditions that silently dropped the first notification after app launch are resolved (ABA-297).

---

## 1.9.0 — 2026-06-29

**Safe-to-Spend**
- **"Can I afford this?"** — a new card on the home screen shows how much you can safely spend for the rest of the month, based on your income, recurring expenses, active budgets, and saving goals. Ask the AI "can I buy X for Y?" and get an instant yes/no with reasoning (ABA-293, ABA-294).

**Bank notification capture (Android)**
- **Expenses from bank notifications** — the app can now read your bank's push notifications (e.g. "Card charged: 45.00 PLN at Biedronka") and suggest adding the expense automatically. Works with Polish banks (mBank, PKO, ING, Millennium, Pekao, Santander, Alior) and a generic fallback for other countries. Enable in Settings → Auto-capture (ABA-295).
- **Smart dedup** — if a captured notification matches a transaction you already imported via bank CSV, the app detects the duplicate and suggests merging instead of creating a double entry (ABA-296).

**Web — Desktop layout**
- **The web app now has a laptop-friendly layout** — at 1024 px and wider you get a left sidebar for navigation, a full-width top bar (account, currency, alerts, settings), and a two-column widget grid on the Dashboard. Mobile and narrow browser windows are unchanged (ABA-289, ABA-290).

**Notifications**
- **Tracking gap reminder** — if you haven't logged any expenses for 3 or more days, the app sends a gentle nudge to keep your streak going. Reminds every 3 days (day 3, 6, 9…). Toggle it off in Settings → Notifications (ABA-292).

**Fixes**
- Sign in with Google now works correctly on the web app — the nonce required by Google's OpenID flow is now generated and sent, eliminating the "invalid_request" error (ABA-291).

---

## 1.8.0 — 2026-06-22

**Sign in with Google**
- **"Continue with Google"** is now available on the login and registration screens — no password needed. Existing accounts are automatically linked if the email matches your Google account (ABA-282).

**AI chat**
- **Amounts now appear in your display currency** — when you ask the AI about expenses, budgets, or category breakdowns, it converts every figure to your selected currency on the fly (ABA-263).
- **Better language detection** — the AI no longer confuses French for Spanish when your message contains accented characters that both languages share (ABA-264).

**Savings goals**
- **Contribution history** — the goal detail screen now shows a log of every deposit: how much, when, and whether it was added manually or by the AI (ABA-262).

**Pro plan**
- **AI features are now Pro** — Fat Finder, Spending Story, and AI Insights require a Pro subscription. A prominent 7-day free trial invite appears when you hit the limit (ABA-265, ABA-266).

**Web**
- Marketing landing at [ai-budget.pl](https://ai-budget.pl) in 9 languages, with an SEO blog, Privacy Policy, Cookie Policy, and About page (ABA-267–ABA-281).

---

## 1.7.0 — 2026-06-15

**Wallet**
- **See how your balance changes over time** — the wallet now shows a monthly balance-change chart, with a green/red bar for each month, a 6-month / 12-month toggle, and a currency switch to view totals in any supported currency (ABA-257, ABA-258).

**Subscriptions**
- **Renewal calendar** — switch the Subscriptions screen between List and Calendar views to see, at a glance, which days your subscriptions renew (ABA-259).

**Merchants**
- **Cleaner merchant names from bank imports** — Polish bank brands now import under one tidy name (e.g. every "BIEDRONKA 1234 WARSZAWA" becomes "Biedronka") (ABA-254).
- **Merge merchants in bulk** — on the Merchants screen, select several variants and merge them into one; the app also suggests likely groupings, and dismissed suggestions stay dismissed across sessions (ABA-254).
- **The app learns your categories** — when you change an expense's category, the app remembers the merchant → category mapping and automatically applies it to future bank and Wise imports. Manage the learned rules at the bottom of the Merchants screen; they sync across your devices (ABA-260).

**Email**
- Summary report emails were **restyled to match the app's look and feel** (ABA-250).

**Fixes**
- Slack bot: receipt photos, voice messages, and PDF statements work again — uploaded files were being silently dropped (ABA-256).

**Under the hood**
- Moved push-notification strings into the shared types package, added test coverage for the subscription manager, and sped up the Windows dev bundler by scoping Metro's file crawl (ABA-251, ABA-252, ABA-253, ABA-255).

---

## 1.6.0 — 2026-06-11

**Anomaly alerts**
- **The app now watches your money for you** — it proactively flags unusual activity: a possible duplicate charge, a subscription or recurring payment that got more expensive, a merchant that "looks like a subscription", or a category spike well above your usual. Tap the new bell on the home screen to see every alert, and turn them on/off in Settings → Notifications (ABA-242).
- Alerts work for expenses added by hand, by voice, from receipts, via the bots, and from bank imports; the duplicate-charge check matches by merchant **or** description, so a copied expense is caught even without a merchant (ABA-245).

**Refreshed home & header**
- **New unified header** across the home screen and every tab — the account and display currency are now separate pills, the greeting was removed for a cleaner look, and a white divider tidies the layout (ABA-243).
- **Quick actions wrap to rows** — every shortcut is visible at once instead of hiding behind a horizontal scroll, with refreshed brand icons (ABA-244).

**Fixes**
- Amount fields now accept a **comma** as the decimal separator (ABA-241).
- Web: fixed logout not clearing the session, so you stay logged out after a refresh (ABA-235).
- Belarusian: added the missing encryption-screen translations (ABA-236).

---

## 1.5.1 — 2026-06-07

**Web app**
- **AI Budget Assistant is now on the web** — open it right in your browser at [ai-budget.pl](https://ai-budget.pl). Log in, manage accounts, add expenses and income, chat with the AI, and browse your dashboard — no install needed (ABA-213, ABA-214).
- Web parity polish — reference-data screens, login/chat **Enter to submit**, centered action strips, dialogs, lists, tab bar, and safe-area fixes; debts now feed the Financial Health score correctly on web (ABA-218, ABA-220).

**Subscription Manager**
- **Track your recurring charges** (Netflix, gym, SaaS…) in one place — add a subscription with its amount, billing cycle, and next renewal date, and see your monthly total at a glance. Reachable from Settings, the home quick-action strip, and the Fat Finder "Track this" button (ABA-208, ABA-209).
- Get a **reminder 3 days before** each renewal, and the app can **auto-record the expense** on the renewal date and advance to the next cycle (ABA-211).

**Home screen**
- **Customize your quick actions** — choose which shortcuts appear in the home strip and drag to reorder them, right alongside the widget settings (ABA-207).

**Languages**
- Added **Dutch (Nederlands)** across the app, bots, and help docs (ABA-204).

**Chat bots**
- **Slack: add to any workspace** — connect the Slack bot through a one-tap "Add to Slack" install flow, with each workspace's token encrypted at rest (ABA-200).

**Admin**
- Sortable **Users** table (name, email, registered, last login) and clickable **App Versions** rows that open full release details (ABA-202).

**Fixes**
- Fixed AI chat where your message bubbles could wrap one character per line (ABA-206).
- Fixed a doubled Financial Health widget and the detail breakdown collapsing on mobile (ABA-219, ABA-221).
- Fixed the Subscriptions list row where the delete button overlapped the amount (ABA-212).

---

## 1.4.1 — 2026-06-04

**Chat bots**
- New **Slack bot** — connect your account to Slack and manage money straight from a direct message: AI chat, add expenses and income by text or voice, scan receipt photos, manage budgets and categories. Full feature parity with the Telegram and WhatsApp bots; link with a 6-character code (ABA-194).
- The Slack bot shows a **💭 "thinking" indicator** while it works, and echoes the recognized transcript for voice messages, so it's always clear it's processing (ABA-196).

**Home screen**
- **Financial Health Score** — a single 0–100 gauge on the Dashboard summarizing budget adherence, savings rate, goal progress, and debt health, computed entirely on-device with no AI cost (ABA-193).
- **Reorder your Dashboard widgets** — drag the handle in Settings → Dashboard Widgets to arrange the home screen your way; "Reset to default order" restores the original layout (ABA-189).

**Income**
- Capture income by **voice** or by **scanning an invoice/receipt** — the same fast capture flow already available for expenses (ABA-190).

**Under the hood**
- Refactored the chat screen into focused hooks and components (ABA-198).

---

## 1.3.1 — 2026-06-02

**Currency**
- Switch your **display currency** straight from the account switcher — the pill now shows the base-currency symbol (e.g. `Personal · $`), and its menu has a **Display currency** chip for each supported currency. Changing it instantly reconverts every total across the app, for all roles (ABA-187).

**Stability**
- Fixed a crash on launch where the app would close right after opening (and Samsung Device Care reported it "crashing frequently"). It happened when Android restored the app after the OS had killed it in the background (ABA-188).

**Under the hood**
- Faster investment asset-price updates and transaction creation (ABA-186).
- Internal refactors and more test coverage — large screens/hooks split into focused modules, tighter API typing (ABA-180, ABA-181, ABA-182, ABA-183, ABA-184, ABA-185).

---

## 1.3.0 — 2026-05-30

**Analytics**
- New **Top merchants** breakdown on the Analytics tab — where you spend the most, by merchant (ABA-171).
- **Income breakdown by category** (donut), alongside the existing expense breakdown (ABA-175).

**Bulk expense operations** (ABA-173 + fixes)
- Multi-select: select several expenses and **set category**, **add tag**, or **delete** them at once.
- Long-press a row again opens the **Edit / Duplicate / Delete** menu; bulk mode is the **Select multiple** item (long-press regression fixed, ABA-168).
- Fixed bulk **delete** where expenses reappeared after refresh — two causes: server route ordering and local-id (`clientId`) resolution (ABA-166).
- Fixed **tag assignment**: server-side links weren't saved due to a tag-id mismatch — added reconciliation via `Tag.clientId`; tags now load in the bulk picker (ABA-167).

**Import**
- **Revolut statement import** (CSV) (ABA-176).

**Under the hood**
- Sync payload typed per entity, no `as any` casts (ABA-174).
- Docs: `PATCH /expenses/bulk` endpoint, bulk operations, tag reconciliation, Revolut — in both technical and user help (ABA-177).

> Production infrastructure (encrypted off-site DB backups, disk/container monitoring, log rotation, DR runbook, build-cache pruning on deploy) shipped in 1.2.0 (below) and continues to run.

---

## 1.2.0 — 2026-05-29

Large release: ~196 commits after 1.0.0. Main themes.

**Bank & transfer import**
- Polish bank statement import: **mBank, PKO** (CSV), **Erste, Alior** (PDF), universal column mapping; **Wise import** (CSV).
- **Import history** with rollback and deduplication; request-a-bank flow.

**Expenses & categorization**
- **Merchant** field on expenses (OCR / import / manual), **merchant management** screen (rename / merge / delete).
- Recurring expenses, category splits, project links.

**AI & bots**
- **Telegram** and **WhatsApp** bots: AI chat, voice (Whisper), receipt OCR.
- Shared AI chat for shared accounts; AI commands for debts and savings goals.

**Finance**
- **Debts & loans**, **savings goals**, **investment portfolio**, **referrals**, **gamification**.
- Wallet, currency exchange, account transfers; initial-balance editing.

**Security & privacy**
- **End-to-end encryption** of sync (E2EE) with recovery.
- **Viewer** role (read-only) with write blocking on the server, in AI chat, and in bots.

**Performance & infrastructure**
- Caching layer (Redis), restart-resilient throttling, connection pool, parallel sync.
- **Automated PostgreSQL backups**: nightly, encrypted (`age`), off-site to GitHub Releases, GFS retention, Telegram alerts, restore runbook.
- **Fault tolerance**: disk/container monitoring, Docker log rotation, full-server-rebuild DR runbook, build-cache pruning on deploy.

**Other**
- Scenario simulator, widgets, reference-data hub, unified bots screen, app-version gate, and more.

---

## 1.0.0 — 2026-04-10

First public release.

- **Expense & income** tracking, **budgets** with periods and history.
- **Analytics**: breakdowns, trends, drill-down, calendar.
- **AI assistant**: financial Q&A and actions via chat (create expenses/budgets, etc.), with automatic language detection (8 languages).
- **Multi-account** (personal / shared / business) with roles and invitations.
- **Voice input** and **receipt scanning** (OCR).
- Wallet and multi-currency, tags, projects.
- Offline-first: local SQLite + server sync.
- 8 UI languages, dark / light themes.
