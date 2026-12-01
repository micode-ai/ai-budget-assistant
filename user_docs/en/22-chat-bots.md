# Chat Bots — Telegram, WhatsApp & Slack

> Manage your finances directly from Telegram, WhatsApp, or Slack. Chat with AI, add expenses, scan receipts, and send voice messages — without opening the app.

## Overview

Connect your account to **Telegram**, **WhatsApp**, **Slack**, or any combination at the same time. All three bots offer identical features — use whichever messenger you prefer.

To connect: **Settings → Chat Bots**.

## Linking Your Account

### Telegram
1. Tap **Connect Telegram** — a 8-character code appears (valid 10 minutes)
2. Open Telegram and find the bot
3. Send `/link YOUR_CODE` (e.g. `/link A3F2B1`)
4. You'll see "Account linked successfully!"

### WhatsApp
1. Tap **Connect WhatsApp** — a code and QR code appear
2. Tap **Open WhatsApp** (the message is pre-filled) or scan the QR code
3. Send `link YOUR_CODE` to the bot
4. You'll see "Account linked successfully!"

### Slack
1. Tap **Connect Slack** — a 8-character code appears (valid 10 minutes)
2. Open Slack, find the **AI Budget Assistant** app and open a direct message with it
3. Send `link YOUR_CODE` (e.g. `link A3F2B1`)
4. You'll see "Account linked successfully!"

> Telegram, WhatsApp, and Slack can all be connected to the same account at the same time.

## What You Can Do

- **Add expenses or income**: type naturally or use commands
- **AI Chat**: ask any financial question — same AI as in the app
- **Voice messages**: speak your expense or question (2 AI requests per message)
- **Receipt photos**: send a photo to scan automatically (2 AI requests per photo)
- **Check AI usage**: `/usage`
- **Switch accounts**: `/account`

## Commands

| Command | What it does |
|---|---|
| `/link CODE` | Link your messenger to the app |
| `/expense 50 lunch` | Add an expense |
| `/group 120 pizza` | Add an expense to a shared group |
| `/income 3000 salary` | Add an income |
| `/category expense Food` | Create a category |
| `/usage` | View AI request usage and limits |
| `/account` | Switch active account |
| `/newchat` | Start a fresh AI conversation |
| `/unlink` | Disconnect the bot |
| `/help` | Show all commands |

> In **WhatsApp** and **Slack**, commands work with or without the leading `/`. You can also just type an amount and description: `50 lunch`.

## Adding an expense to a shared group

Send `/group 120 pizza` to add an expense to one of your shared groups (in WhatsApp and Slack, `group 120 pizza` works too). If you are in several groups, the bot asks which one — pick it from the list. Then check the card: group, amount, description, *paid by you*, *split equally* — and tap **Confirm**, or **Cancel** to add nothing. You are always the payer and the expense is always split equally among all members; for another payer or a different split, add it in the app. To enter another currency, put it after the amount (`/group 25 EUR taxi`): the expense is converted into the group currency at today's rate, and if no rate is available the bot says so and adds nothing. Archived groups are not offered, and this does not use AI requests.

## Receipt Scanning

1. Take a photo of a receipt and send it to the bot
2. The bot extracts the amount, date, and vendor using OCR
3. If the date is wrong, send the correct date in `DD.MM.YYYY` format
4. Confirm to add the expense, or cancel

### Fixing the scanned lines

OCR sometimes misreads a price, invents a line, or misses one. Tap **✏️ Items** (on WhatsApp: **✏️ Edit → Items**) and send one correction per message:

| Message | What it does |
|---|---|
| `3 = 14.69` | sets the price of line 3 |
| `3: Rye bread` | renames line 3 |
| `3 -` | deletes line 3 |
| `+ Bread 5.99` | adds a line |
| `= 233.98` | corrects the receipt total |

Both `14.69` and `14,69` work. After every correction the bot re-sends the numbered list and a `Lines: … · receipt total: …` line — when those two disagree, something on the receipt is still misread. The category split is rebuilt from the corrected lines, so correct the total too when you change a price.

When you are done, tap **Add expense** — nothing is saved until you do, and cancelling discards every correction. Only the lines and the total can be corrected here; to change a line's category, open the expense in the app.

### Fuel receipt → fuel log

When the scanned receipt is from a fuel station and the litres and price per litre were read clearly, the bot offers **⛽ Add to fuel log (your car)** right after you save the expense (on WhatsApp the button reads **⛽ Add to fuel log** and the car is named in the message). Tap it and type the odometer reading in km, for example `123456`; the fill-up is logged as a full tank for that car. The car is picked the same way as in the app: your only car, else the one you last logged a fill-up for, else the only car with that fuel type — when it is still unclear, no button is shown. Tap **Skip** to leave the expense without a fill-up; any other message you send goes to the chat as usual. Viewers cannot log fill-ups.

## Multiple Accounts

If you have several accounts (e.g. "Personal" and "Family"):
- Mention the account name in your message: "Show expenses in Family" — the AI queries that account for this message only
- Use `/account` to permanently switch the default account for the bot

## AI Request Cost

| Action | AI requests used |
|---|---|
| Text message / AI chat | 1 |
| Voice message | 2 |
| Receipt photo | 2 |

When your limit is reached, the bot notifies you instead of processing the request. Use `/usage` to check remaining requests.

## Currency Support

The bot recognizes currency symbols: ₴ (UAH), $ (USD), € (EUR), zł (PLN), £ (GBP), ₽ (RUB).

**Examples:** `/expense 50$ lunch` · `50 zł lunch` · `expense 100₴ groceries`

## Charts

Ask the bot for a picture of your spending. Send `/stats` in Telegram (or `stats` in WhatsApp and in a Slack direct message), pick a chart, then a period.

| Chart | Plan |
|---|---|
| Spending over a period | Free |
| By category | Free |
| Month vs month | Pro |
| Budgets | Pro |
| Safe to spend | Pro |
| Income vs expense (last 6 months) | Pro |
| Top merchants | Pro |
| Spending calendar (a month as a day grid) | Pro |
| Category trends (last 6 months) | Pro |
| Upcoming charges (next 30 days) | Pro |
| By member (shared accounts) | Pro |
| Goals and debts | Pro |

The chart picker is grouped: **Spending**, **Budget & money** and **Family & goals**. Under a chart you see the charts of its group and three group buttons; tap a group to switch it — the chart stays on screen and the period stays selected.

Notes: the spending calendar shows a month (this or last), future days stay empty. Category trends, upcoming charges and goals and debts ignore the period. "By member" works only on shared, business and trip accounts with at least two members. With the middle encryption level, category trends, upcoming charges and goals and debts are not available either.

**Periods:** this week, this month, last month, last 3 months. A custom date range is a Pro feature: ask for it in chat, e.g. "show my spending from 1 to 20 October".

**Ask in chat:** you can also write "show me where my money went this month" — the bot answers and sends the chart after its reply.

**Any chart by question:** ask for a chart of a project, a category, a store or a word ("coffee by week as a line"), or of your income, and the bot sends it as an image. Only spending by category for this week or month is free; the rest is Pro.

**Encryption:** with the strongest encryption level no charts are available, and with the middle level the by-category, budgets and top merchants charts are not (category, budget and merchant names are encrypted).

The numbers come from your own data, never from the AI. If there is no data for the period the bot says so instead of drawing an empty chart. In Slack, charts work in direct messages only. You can request up to 10 charts every 10 minutes.

## FAQ

**Q: Can I connect Telegram, WhatsApp, and Slack?**
Yes — they are independent links and all work simultaneously.

**Q: What language does the bot use?**
The language from Settings → Appearance.

**Q: Do I need a subscription to use the bots?**
The bots use AI requests from your plan's monthly allowance. Free plan users have a smaller monthly limit.

---

*See also: [AI Chat](./07-ai-chat.md) | [Accounts](./09-accounts.md) | [Settings](./11-settings.md)*
