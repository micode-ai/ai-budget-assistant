# Settings

> Customize your profile, appearance, dashboard widgets, notifications, and data sync. Change your language, currency, theme, and manage your account preferences.

## Overview

Access Settings by tapping the **gear icon** in the top-right corner of any screen.

Settings are grouped into labelled sections. Tap any row to open its screen:

| Section | What's inside |
|---|---|
| **Account** | Profile, accounts, your plan, security and encryption |
| **Personalise** | Appearance and language, dashboard widgets and quick actions, notifications, AI preferences |
| **Capture & connect** | Bank import, chat bots, e-mail receipts, connected apps |
| **Data** | Reference data (categories, merchants, products, tags, projects and more), reports, sync and backups |
| **Help** | Help center, write to the developer, What's New, About |
| **Share** | Invite friends, share the app |

Some rows appear only when the feature is available for your account (for example e-mail receipts or connected apps). On a computer (the web app on a wide screen) the same sections appear in the left column, and the reference data screens are listed directly under **Data**.

> **Tip:** The **Help** row opens the help center directly — you no longer need to go through About.

## Profile & Account

![Settings — Profile section](../img/settings-0.jpg)

- **Avatar** — displays your initials with a colored background
- **Name** — your display name. Tap the pencil icon to edit
- **Email** — your account email. Tap the pencil icon to start an email change (see [Change email address](#change-email-address) below)
- **Timezone** — tap the pencil icon to change. A searchable picker appears with 90+ timezones (e.g., "Europe/Warsaw")

### Currency

Select your default currency by tapping one of the currency chips:

**USD** | **EUR** | **PLN** | **GBP** | **UAH** | **RUB** | **BYN**

The selected currency is highlighted. This sets the default currency for new expenses, income, and Dashboard displays.

### Change email address

To change your account email:

1. Go to **Settings → Profile** and tap the pencil icon next to your current email address.
2. On the **Change Email** screen, enter your **new email address** and your **current password**.
3. Tap **Send verification code** — a 6-digit code is sent to the *new* address.
4. Enter the code in the next step and tap **Confirm email change**.

Your email is updated immediately and new login tokens are issued. If you close the app before entering the code, the next time you open the Change Email screen it will resume at Step 2 for up to 30 minutes.

> **Note:** The verification code expires in 30 minutes. Tap **Resend code** to go back to Step 1 and request a new code.

### Sign out of all other devices

Lost a phone, sold an old one, or used a shared computer? Go to **Settings → Profile** and tap **Sign out of all other devices**, then confirm. Every other phone, tablet and browser signed in to your account is asked to sign in again; the device you are using stays signed in.

> **Not affected:** connected apps (revoke them under Connected apps) and chat bot links (Telegram, WhatsApp, Slack).

## Appearance & Language

### Language

Choose from 11 supported languages:

| Code | Language |
|---|---|
| EN | English |
| RU | Русский |
| UA | Українська |
| PL | Polski |
| ES | Espanol |
| FR | Francais |
| DE | Deutsch |
| BY | Беларуская |
| NL | Nederlands |
| PT | Português (Portugal) |
| BR | Português (Brasil) |

Tap a language chip to switch. The interface updates immediately.

### Appearance

Choose your theme:

- **System** — follows your device's light/dark mode setting
- **Light** — always use light theme
- **Dark** — always use dark theme

**Accent color** — pick the app's highlight color, used for buttons, links, and the active tab. Tap a preset swatch, or tap **Custom** to open the color picker and choose any color. Your accent works in both light and dark mode and is saved to your account, so it follows you across devices. Tap the default swatch to go back to the original color. So that text on buttons and links always stays easy to read, the app may paint your color a little darker or lighter, or put dark text on it instead of white — the preview in the picker shows exactly how it will look.

**Text size** — make all text in the app bigger: choose Default, Large or Extra large under Appearance. A sample row shows the result right away. The setting applies on this device only (it is not synced), and together with your phone's own font size it never grows past a size where screens stop fitting.

**Haptic feedback** — a light tap when you save, delete, or cross a budget limit. Turn it on or off under Appearance; it applies on this device only (phones and tablets, not the web).

## AI Preferences

### AI Response Style

Control how the AI communicates with you across all AI features (Chat, Stories, Insights, Fat Finder, Goals):

| Mode | Description |
|---|---|
| **Simple** | Plain language, no jargon — great for beginners |
| **Balanced** | Mix of simple and technical — the default |
| **Expert** | Financial terminology, detailed analysis — for professionals |

Tap a chip to switch. The change applies immediately to all new AI-generated content.

> See [AI Response Mode](./20-ai-response-mode.md) for details on what each mode changes.

### AI Model

Choose the AI model used for all AI features (Chat, Receipt Scanning, Categorization, Insights, Stories, Goals). This directly affects **response quality** and **AI quota usage**:

| Model | Speed | Cost | Best For |
|---|---|---|---|
| ⚡ **Fast** | Fastest | ×0.75 quota | Quick categorization, simple queries |
| ⚖️ **Balanced** | Medium | ×1 quota | General use — the default |
| ✨ **Quality** | Slower | ×1.5 quota | Complex analysis, detailed insights |

> **Tip:** With the Free plan (50 AI requests/month), switching to **Fast** gives you ~66.7 effective requests. Switching to **Quality** gives you ~33.3.

Tap a chip to change. The model takes effect immediately for all new AI requests.

## Dashboard Widgets

Control which sections appear on your [Dashboard](./02-dashboard.md). Tap the toggle next to each widget to show or hide it:

| Widget | Description |
|---|---|
| **Gamification** | Level, XP progress bar, and daily streak |
| **Monthly Budget** | Budget remaining with a color-coded progress bar |
| **Income & Expenses** | Combined card showing monthly income and expenses side by side |
| **Debts & Loans** | Summary of what you are owed and what you owe |
| **Net Profit Chart** | 6-month line chart of net profit (income − expenses) |
| **Net Capital** | Total net worth across all wallets |
| **Fat Finder (AI Insights)** | Monthly spending audit with savings opportunities |
| **Calendar** | Monthly calendar grid with income/expense dots |
| **Goals** | Top active savings goal with progress bar |
| **Wallet Balances** | Horizontal scroll of wallet balances by currency |

> **Tip:** Your choices are saved automatically and persist across app restarts.

You can also **drag the handle** next to a widget to reorder it on the Dashboard, and tap **Reset to default order** to restore the original arrangement.

## Notifications & Integrations

![Settings — Notifications section](../img/settings.jpg)

### Notifications

Toggle switches for notification preferences:

| Setting | Description |
|---|---|
| **Push Notifications** | Master toggle — enable or disable all push notifications |
| **Budget Alerts** | Get notified when you reach budget thresholds |
| **Shared Account Activity** | Get notified when others add expenses to shared accounts |
| **Debt Reminders** | Get notified 3 days before a debt is due and when it becomes overdue |
| **Recurring Expenses** | Get reminded when a recurring payment is due |
| **Subscription Renewals** | Get notified 3 days before a tracked subscription renews |
| **Anomaly Alerts** | Get notified about unusual spending: duplicate charges, price increases, or category spikes |
| **Tracking Reminder** | Get a nudge if you haven't logged any expenses for 3+ days, plus one reminder the day after you sign up if you haven't added anything yet |

**Quiet hours:** switch on to hold non-urgent notifications overnight (default 22:00–08:00, in your time zone). They arrive when the window ends; security alerts always arrive immediately.

**Away mode:** going on holiday or ill? Pick 7, 14 or 30 days to pause logging reminders, tracking-gap warnings, month-in-review and month-end checklist pushes until that date. Security, bill and shared-account alerts still arrive. Tap **Resume now** to end it early.

### Telegram Bot

Link your Telegram account to receive notifications and manage expenses via the Telegram bot. See [Telegram Bot](./22-telegram-bot.md) for details.

## Security & Encryption

Set up end-to-end encryption (E2EE) to protect your financial data. See [Encryption](./15-encryption.md) for details.

**Change your password.** In Settings → Security tap **Change password**, enter your current password and the new one twice (at least 8 characters with an upper-case letter, a lower-case letter and a digit). With two-factor authentication on you are also asked for a code. This device stays signed in, your other devices are signed out, and you get an e-mail confirming the change. Forgot the current one? Use **Forgot password?** on the sign-in screen. Accounts that only use Google sign-in have no password, so the option is not shown.

**Share usage statistics.** Below encryption, this switch decides whether the app records which screens you open and whether actions such as adding an expense succeed. It never records amounts, names or anything you type. The statistics are linked to your account, help us see which features are used, and are kept for 90 days. It is on by default and applies to this device only; turning it off also deletes anything not yet sent.

**Two-factor authentication.** Optional. In Settings → Security tap **Turn on**, enter your password, scan the QR code with an authenticator app (on a phone you can open the app directly or copy the key), then type the 6-digit code. You get 10 recovery codes, shown only once: save them. Each works once instead of the app code. From then on, signing in with e-mail and password also asks for a code. Signing in with Google does not (Google has its own second step), and neither does opening the app with a fingerprint or a saved session. Telegram, WhatsApp and Slack bots and connected apps are not affected. To turn it off you need a code or a recovery code; your other devices are then signed out, as they are after using a recovery code. If you lose both the phone and the recovery codes, contact support. Accounts that only use Google sign-in have no password to protect, so the option is not offered. An older version of the app cannot ask for the code: update it first. Turning it on also signs out your other devices.

## Categories

Access via **Settings → Reference data → Categories**.

View and manage all your expense and income categories in one place.

- **All categories listed** — both expense and income categories are shown together
- **Delete a category** — swipe left on a category or tap the delete icon to remove it
- **Deletion is blocked** if the category has any related expenses, incomes, or budgets — you must reassign or delete those records first
- **System categories** can also be deleted if they have no related records
- **Subcategories** — when you create or edit a category, choose a **Parent category** to file it under another one. There are two levels only: a category that already has subcategories cannot become a subcategory itself, and a parent must be a category of the same type (expense or income) in the same account. Category pickers show subcategories grouped under their parent. A category with subcategories cannot be deleted until they are moved or removed.
- **Subcategories for income** — income categories can have subcategories too. When you create or edit an income category, choose a **Parent category** (income categories only). Income pickers (new income, income details, voice) show subcategories grouped under their parent.
- **Drag and drop to organise** — long-press a category (on desktop web, press and drag) and drop it on a top-level category to make it a subcategory. To move a subcategory back to the top level, drop it on the line between two top-level categories. The list order does not change. A message explains why a drop is refused: a category that already has subcategories cannot become a subcategory, nothing can be dropped onto a subcategory, expense and income categories cannot be mixed, and the deposit category stays outside the hierarchy. Drag and drop needs an internet connection (offline, a long-press shows a message), viewers cannot drag, and there is no auto-scroll at the screen edges — drag within the visible list.
- **Standard categories follow your app language** — a category the app created for you (such as Groceries or Deposit) is shown in the language you currently use, so switching the app language renames it on screen without creating a duplicate. If you rename a standard category yourself, your name is kept in every language. Categories you created yourself always show exactly what you typed.

> **Note:** Deleting a category is permanent and cannot be undone.

## Vehicles

Access via **Settings → Reference data → Vehicles**. Vehicles belong to the account you are in — the screen names it, and each account has its own list. Created one in the wrong account? Open it and tap **Move to another account** — possible while it has no fill-ups.

See what your car costs in fuel. Add a vehicle with its name and fuel type (petrol, diesel, LPG, electric, hybrid or other). Each vehicle shows its consumption per 100 km, the fuel cost per 100 km and per km in your display currency, the number of fill-ups and the distance covered. Tap **Show fill-ups** for the list.

To log a fill-up, open a fuel expense: when the account has a vehicle, the expense shows a **Fill-up** section. Tap **Mark as a fill-up** and enter the amount (litres, or kWh for an electric car), the odometer reading and whether you filled the tank to the top. Consumption is measured between full tanks, so the figures appear after two full-tank fill-ups; a partial fill-up is counted into the next full one. Don't know the odometer? Leave it empty: the litres are counted into the next full tank that has a reading. Neither at hand? Leave both empty: the purchase still counts as fuel in the cost of ownership, just not in consumption.

Other car costs count too. On any expense, the **Car** section lets you pick the vehicle and the kind: fuel, service, insurance, parking, taxes & fees or other (litres and odometer are asked only for fuel). In the vehicle's sheet, **Categories of this vehicle** makes it automatic: pick a kind, tap the categories (for example "Car insurance" as insurance), and their expenses count for the car — past ones as soon as you save, new ones as they arrive. The card then shows the last 12 months: the total, the monthly average, each kind, and all costs per km. Vehicles need an internet connection. Deleting a vehicle keeps the expenses; only the vehicle and its statistics go. Many at once: on the Transactions screen, search (for example "Benzyna" or "Parking"), select the expenses and choose **Assign to vehicle**, then the vehicle and the kind. Fill-ups that already have litres stay as they are.

**Renewals.** In the vehicle's sheet, set the next insurance renewal, the next inspection, the next service date and the odometer reading for the next service (all optional; tap the cross to clear one). You get a reminder 14 and 2 days before each date, and once when a fill-up's odometer comes within 500 km of the service target. Dates due within 30 days or already past appear as chips on the vehicle's card and on its screen, which also has a **Renewals** card listing every date. When you mark an expense as insurance or service, the app offers to move that renewal a year forward; nothing changes unless you confirm. If a car insurance policy is linked to the vehicle, the insurance date and its reminders (30 and 7 days before) come from the policy.

**A car you sold.** In the vehicle's sheet tap **Archive** and, if you like, enter the sale date and price. Reminders stop and the car is no longer offered for new costs, but nothing is deleted: it moves to **Archived vehicles** at the bottom of the list, showing all recorded costs, what it sold for and the difference. **Restore** brings it back; **Sale details** corrects the date or price. A linked insurance policy is not changed — close it in Insurance if it has ended.

## Utilities

See whether a utility bill went up because you used more or because the price rose. Access via **Settings → Reference data → Utilities**.

**Adding a reading.** Open a utility bill expense — electricity, gas, water or heating. Under the details tap **Add consumption (kWh, m³, GJ)**, pick the kind, enter the consumption from the bill and its unit, and optionally a **Property** (for example "Flat" or "Cottage") if you pay bills for more than one place. The app works out the price per unit from the expense amount. To change or remove a reading, open the expense again. A newly added expense must sync first; if it has not yet, the app asks you to try again in a moment. Viewers of a shared account see readings but cannot add them.

**Filling it in from the bill.** Tap **Fill in from the bill** and choose a document already attached to the expense, or pick a PDF or photo. AI reads the consumption, the period, the meter readings, the fixed charges and every line of the bill, and puts them in the form; check them before you save. It uses one AI request, the file goes to the AI only when you tap, and your name and address are not kept with the reading. After saving, the expense shows the tariff, the contract end date and **What the bill is made of**. You can then ask the AI chat things like "why did my electricity bill go up?" or "how much is one kWh?". The period decides which month the bill belongs to, and fixed charges are left out of the unit price. In accounts with encryption, documents cannot be read. If the expense was made from a scanned receipt, **Saved receipt** reads that file, so you do not pick it again.

**What the screen shows.** For each kind: the price per unit month by month, and the consumption. When the latest month's unit price is more than 10% above the average of the three months before it, a note says so. Once a kind has a year of readings, each month is compared with the same month last year — both the price and the consumption. With several properties, pick one at the top or see them all together. Costs are shown in your display currency; a bill in a currency whose exchange rate is unknown is left out of the cost, and the screen says so. Planned expenses are not counted.

**Payment plans.** If a supplier (gas, electricity, internet, rent, insurance…) gave you a table of payments, tap **Add plan** at the top of this screen. Fill it from a photo or PDF (one AI request) or set equal monthly payments, then change any date or amount. Ticked rows are already paid and add no expense. You pay the supplier yourself; the app reminds you 3 days before, on the day, and 1 and 7 days after the date if the payment is still not marked. Tap **I paid the next one** to record the expense, or link one that is already in your list. Unpaid payments count in the budget projection, Safe to spend and the 30-day forecast. If the same bill already repeats as an expense, the form offers to stop the repeat.

**Bills by service.** The top card shows what each service cost over the last 12 months: gas, electricity, water, internet and the rest. Tap a service to see its months. Advance payments and bills without a consumption count too; bills in the **Bills & Utilities** category with no known service are under **Other**. The same card is in **Analytics**. The service is read from the supplier or the description, in any category. Open a service to see the bills behind it. Tap a bill to choose another service or **Not a bill**: the choice also applies to that supplier's other bills.

**Expenses you already recorded.** If a plan's payment is already in your expenses, the plan shows it under **Already recorded expenses**. Tick the right ones and tap **Link selected**: the payment becomes paid and no second expense is created.

## Data & Reports

### Data & Sync

- **Last Synced** — shows when your data was last synced with the server (e.g., "5 min ago" or "Never")
- **Sync Now** — tap to manually trigger a data sync
- **Waiting to sync** — if changes made offline have not uploaded for a while, a chip shows how many are waiting. Tap it to see what they are and to sync now. It disappears once everything is backed up. A red chip means the server did not accept some entries: they stay on your phone. Open the entry and correct it, or tap the chip to try again.

> **Note:** The app works offline. Your data saves to your device and automatically syncs when you're back online. Use **Sync Now** to force an immediate sync.

### Reports & Email

Manage your report and email preferences:

- **Weekly Email Summary** (Business) — toggle on/off, choose the day of week
- **Monthly Digest Email** (Pro+) — toggle on/off
- **Generate Report** — opens the [Export & Reports](./16-export-reports.md) screen
- **Export Backup** — creates a full JSON backup of your account data
- **Restore Backup** — import a previously exported backup file

### Write to the developer

Settings → **Write to the developer**. Ask a question, report a bug or suggest an idea directly to the developer.

You can also open it from the **Help** screen via the **Write to the developer** card.

- Write in **any language** — the developer reads every message in his own language.
- Replies arrive here and as a push notification, **translated into your language**. The original text is one tap away. If you have not opened a reply, it also reaches you by e-mail (one e-mail per batch of unread replies; the e-mail has an unsubscribe link).
- The **Auto-translate** toggle controls whether replies are translated automatically.
- The developer usually replies within about a day. You can send up to **10 messages per day**.
- Do not paste passwords, card numbers or other private data.

## About

- **Version** — current app version number
- **Help** — opens the in-app help center; use the search bar at the top to jump straight to an article instead of scrolling the full list
- **Support** — send an email to the support team
- **Privacy Policy** — view the privacy policy
- **Terms of Service** — view the terms of service

## Log Out

On the main Settings screen, tap **Log Out** at the bottom. A confirmation dialog will appear — confirm to sign out of your account.

## FAQ

- **Q: I changed my language but some text is still in the old language. What do I do?**
  **A:** The language change is instant for all interface elements. If you notice untranslated text, try restarting the app.

- **Q: How do I change my email?**
  **A:** Go to **Settings → Profile**, tap the pencil icon next to your email, and follow the two-step verification flow. A 6-digit code is sent to your new address to confirm the change.

- **Q: What happens to my data when I log out?**
  **A:** Your data remains stored on the server. When you log back in, everything will be restored. Local data on the device may be cleared.

---

*See also: [Accounts](./09-accounts.md) | [Subscription Plans](./12-subscription.md) | [Export & Reports](./16-export-reports.md) | [AI Response Mode](./20-ai-response-mode.md) | [AI Chat](./07-ai-chat.md)*
