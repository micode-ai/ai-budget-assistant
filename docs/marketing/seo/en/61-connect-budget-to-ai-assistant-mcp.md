---
title: "Connect Your Budget to Claude or ChatGPT via MCP (Read-Only)"
meta_description: "Add AI Budget as a custom MCP connector and ask your assistant about your real spending. Steps, example questions, what it can see, how to disconnect."
target_keyword: "connect budget to AI assistant MCP"
slug: "connect-budget-to-ai-assistant-mcp"
pair: "ai-assistant-mcp"
lang: "en"
date: "2026-12-02"
---

# Connect Your Budget to Claude or ChatGPT via MCP (Read-Only)

**You can add AI Budget to your AI assistant as a custom connector, then ask things like "how much did I spend on groceries last month?" and get an answer worked out from your real expenses.** The assistant can only read. It cannot add, change or delete anything, and you decide which accounts it sees. Setup takes about two minutes. (As of December 2026.)

## What is MCP, in two sentences

MCP (Model Context Protocol) is an open standard that lets an AI assistant call tools in another service, instead of guessing from what it was trained on. AI Budget publishes one such connector, so an assistant that supports custom MCP connectors can look up your expenses, income and budgets when you ask.

The connector address is:

```
https://api.ai-budget.pl/mcp
```

## Before you start

- You need an AI Budget account with at least one expense in it. You can sign up in the browser at [ai-budget.pl](https://ai-budget.pl) or install the Android app from [Google Play](https://play.google.com/store/apps/details?id=com.budget.assistant).
- You need an assistant that supports custom MCP connectors. Claude does. Other assistants, including ChatGPT, offer custom connectors on some plans and in some modes, so check what your plan allows. On a workspace or team plan, an administrator may have to add the connector for you.
- You must be an **owner or editor** of the AI Budget account you want to share. An account you can only view cannot be connected.

## How to connect: step by step

### In Claude

1. Open **Settings → Connectors → Add custom connector**.
2. Paste `https://api.ai-budget.pl/mcp` as the address and confirm.
3. Claude opens an AI Budget page in your browser. Sign in as usual.
4. The page shows the assistant's own name and a note that it was **registered automatically by an AI assistant**. That note is honest: AI Budget has not vetted that assistant, so connect only an assistant you started yourself.
5. Tick the accounts the assistant may use and tap **Allow**. The button stays disabled until at least one account is ticked.
6. Go back to the chat and ask a question.

### In other assistants

The flow is the same everywhere: find where your assistant adds a custom MCP connector, paste the same address, then sign in and approve on the AI Budget page. Menu names differ from product to product, so follow your assistant's own instructions for that first step.

## What you can ask

The assistant picks the right tool on its own. Questions that work well:

- "How much did I spend on groceries last month?"
- "Show my five biggest expenses in November."
- "Which category grew the most between October and November?"
- "List everything I paid at a given shop this quarter."
- "Am I on track with my monthly budget?"
- "What was my income minus expenses for each of the last six months?"
- "Find expenses over 200 zł in a given category."

Because the assistant reads real rows, it can combine them in ways a fixed report cannot: compare periods, spot repeating charges, or draft a short summary for you to paste into a note. For the broader picture of how AI fits into budgeting, see [how AI helps with budgeting](/blog/en/how-ai-helps-budgeting/).

## What the assistant can read

The connector exposes nine read-only tools. In plain language, the assistant can:

- list the accounts you connected;
- list expenses, with filters for date range, category, text in the description or notes, and amount;
- open one expense, including its line items;
- list incomes and open one income;
- list your categories;
- list your budgets and open one, with progress for the current period;
- compute spending totals for a period: overall, by category, or by month.

Long lists come in pages of up to 200 rows, and the assistant fetches further pages when it needs them. Totals are calculated by AI Budget, so they do not depend on the assistant adding rows up correctly.

## What the assistant cannot do

- **It cannot change anything.** There is no tool for adding, editing or deleting expenses, income or budgets. The connector is read-only by design.
- **It cannot see receipt photos.** Photos and PDFs attached to expenses are not available through it.
- **It cannot see accounts you did not tick.**
- **It does not get your password.** You sign in on AI Budget's own page.
- **It cannot read fully encrypted accounts.** An account with full encryption (amounts encrypted too) cannot be connected at all. An account with text encryption can be connected, but descriptions, notes, merchants, item names and tags stay hidden. See the [help page on connected apps](/help/en/connected-apps/) for how encryption levels work with connected apps.

In a shared account, remember the assistant sees everyone's entries there, not only yours. Every owner and editor of that account sees the connection under **Connected apps**.

## Privacy and how to disconnect

Your data is read when you ask a question, and it goes to the assistant you chose, under that assistant's own privacy terms. Share only the accounts you are comfortable discussing with it. A work or business account is a good one to leave unticked.

You can cut an assistant off at any time: open **Settings → Connected apps** in AI Budget and tap **Disconnect** next to it. Access ends immediately, and its next request is refused. If you only want to remove one account, use **Remove account** on that row instead. You also get an e-mail whenever an app is connected, so an unexpected connection does not go unnoticed. If you do not recognise it, disconnect it right away.

## Limitations

- Read-only means no "add this to my budget" from the chat. To log spending, use the app: by [scanning a receipt](/blog/en/receipt-scanner-app/), by voice, or by typing.
- The assistant answers from what is in AI Budget. If an expense was never logged, it does not exist for the assistant.
- Results from very long lists depend on the assistant paging through them. For a precise figure, ask for a total by category or by month, which AI Budget computes itself.
- Support for custom connectors, and the exact menus, are controlled by each assistant vendor and can change.
- Amounts in other currencies are shown in the account's currency in summaries; if a rate is missing, the summary flags it as approximate.

## Is it free?

Connecting uses no separate AI Budget fee that we could find, and there is no paid tier for the connector itself. What it costs you on the assistant side depends on the assistant's own plan and whether that plan allows custom connectors.

## FAQ: connecting AI Budget to an AI assistant

**Can the assistant change or delete my expenses?**
No. The connector has no write tools at all: the assistant can read expenses, income, categories, budgets and spending totals, and nothing else. It cannot add, edit or delete anything, and it cannot download receipt photos.

**Which assistants work with it?**
Any assistant that supports custom MCP connectors and lets you enter a server address. Claude is the one with the steps described above. For ChatGPT and others, availability depends on your plan and on the assistant's connector features.

**Why does the approval page say the assistant was registered automatically?**
Assistants register themselves when you add the connector, so AI Budget has not checked them in advance. The page says so on purpose. Connect only an assistant you started yourself, and review the account list before tapping **Allow**.

**How do I stop an assistant from seeing my data?**
Go to **Settings → Connected apps** and tap **Disconnect**. The assistant loses access at once. You can connect it again later and choose the accounts again.

**Does it work with my encrypted account?**
Accounts with full encryption cannot be connected. Accounts with text encryption can be, but the assistant sees only amounts, dates and categories, not descriptions, notes, merchants or tags.

**Do I need a paid plan?**
We found no paid-plan requirement for the AI Budget side of the connector. Check your assistant's own plan for custom connector support.
