# Bot charts

## What this is
Branded chart images (PNG) delivered inside Telegram, WhatsApp and Slack. Twelve charts in three
picker groups: **Spending** (spending over a period, by category, top merchants, spending calendar,
category trends), **Budget & money** (month vs month, income vs expense, budgets, safe-to-spend,
upcoming charges) and **Family & goals** (member split, goals & debts). The user asks with `/stats`
(`stats` on WhatsApp and Slack) or in chat ("show me where my money went this month"). Two charts
are free (spending over a period, by category); the other ten are Pro. Picker type indexes are
append-only: the five originals, then `income_vs_expense`, `top_merchants`, `spending_calendar`,
`category_trends`, `upcoming_charges`, `member_split`, `goals_debts` (indexes 5-11).

## Entry points
- `apps/api/src/modules/charts/charts.service.ts` — `getChart`: gates, cache, data, render.
- `apps/api/src/modules/charts/chart-data.service.ts` (registry lookup + shared range helpers), `charts/loaders/*.loader.ts` (one `ChartLoader` per type, each declaring `namesEncrypted` — true refuses the chart at encryption tier 1; a new type is a loader file plus an entry in `loaders/index.ts`, pinned by `loaders/chart-loaders.spec.ts`) and `chart-aggregation.util.ts` — numbers.
- `apps/api/src/modules/charts/templates/` — SVG builders (style B), `buildChartSvg` in `index.ts`.
- `apps/api/src/modules/charts/chart-render.service.ts` — resvg rasteriser, one render at a time.
- `apps/api/src/modules/charts/chart-delivery.service.ts` — the single getChart -> refusal -> tier -> send flow.
- `apps/api/src/modules/charts/chart-sender.registry.ts` — per-bot `ChartSender` (Telegram, WhatsApp, Slack).
- Triggers: each bot's `stats` handler under `modules/{telegram,whatsapp,slack}/`, and the `show_chart`
  tool in `modules/ai/services/ai-tool-schemas.ts`.

## Key concepts
Aggregation reads the account's data and produces a plain data object; a template turns it into SVG;
resvg rasterises it to a 1080 px PNG with the bundled Inter fonts; the PNG is cached in Redis;
`ChartDeliveryService` hands it to the bot's `ChartSender`. The picker is grouped (below): buttons
on Telegram and Slack, two lists on WhatsApp.

### Grouped picker
`PICKER_TYPES` (callback index order, never reorder) and `PICKER_GROUPS` / `PICKER_TYPE_GROUP`
(type index -> group) live in `chart-sender.registry.ts`. `pickerButtons(lang, current, tier,
groupIdx?)` returns three rows: the shown group's types (<= 5; the current chart's group unless
`groupIdx` overrides), the three group buttons, the four periods. Buttons carry `kind`
(`type`/`group`/`period`) and `selected` (group).

| | type / period tap (unchanged) | group tap (new) |
|---|---|---|
| Telegram | `st:<ti>:<pi>` | `sg:<gi>:<ti>:<pi>` (<= 64 bytes) — edits only the reply markup in place; if the edit fails (old message) a fresh chart message with the picker is sent, never an error |
| WhatsApp | `st--t--<ti>--<pi>` / `st--p--...` | `sg--<gi>--<ti>--<pi>` — re-sends only the type list (no image, no period list); the type list is the group's charts + one "-> <group>" row per OTHER group, <= 7 of the 10-row limit, titles <= 24 chars |
| Slack | `st_<ti>_<pi>` | `sg_<gi>_<ti>_<pi>` — posts a new picker message (rows <= 5 buttons) |

A group tap keeps the current chart and period in its callback, so the picker needs no server
state. `ChartSender.sendPicker` (optional; WhatsApp and Slack) re-sends only the picker through
`ChartDeliveryService.deliverPicker`; Telegram uses `pickerFor`. Old `st:` callbacks keep drawing
the same chart because the indexes only ever grew.

For a specific subject, income or a grouping these charts cannot do, the model uses `draw_chart` ([adhoc-charts](adhoc-charts.md)).

`show_chart` is offered to the model only when `chat()` is called with `supportsChartAttachments`
(the bot chat handlers). Its handler does not render: it returns a localised summary plus an
attachment, and the bot handler renders after the text reply. The in-app chat never sees the tool.

Cache key: `chart:{accountId}:{currency}:{lang}:{timezone}:{type}:{period}[:{start}:{end}]`,
deleted by `invalidateExpenseChatCache`. Periods are `this_week`, `this_month`, `last_month`,
`last_3_months` and `custom` (valid ISO dates, start <= end, at most 731 days, else the
`invalid_period` refusal).

## Invariants
- **Numbers never come from the model.** The model picks a chart type and period; it is never asked
  for or shown an amount, and the summary text is built from the computed data.
- **The tier is checked on the asking user before the cache**, so a cached Pro chart is never served
  to a free member of the same account.
- **App spend rules apply**: exclusions, split attribution (`attributeToCategories`), parent
  roll-up, FX through `common/utils/fx.ts` with `fxApproximate` flagged. Refunds ARE netted (only
  the total is clamped, not each bucket). The app's on-device Analytics does not net refunds, so
  once refund linking has a UI the bot's category and day figures will differ from the app by the
  linked refunds. The parity test uses refund-free fixtures on purpose.
- **Only elapsed days are drawn**; absent data is never drawn as zero. Empty data means a refusal
  text (`no_data`), never a zero chart. An all-zero month-vs-month and a by-category total <= 0 are
  refused too.
- **Encryption**: `encryptionTier >= 2` gets no chart; tier 1 gets no `by_category`, `budgets`,
  `top_merchants`, `category_trends`, `upcoming_charges` or `goals_debts` (`encrypted_names`: the names are encrypted;
  `income_vs_expense`, `spending_calendar`, `member_split` work at tier 1) and a refusal text instead.
- **Budgets are capped at 6 rows** (data service AND template) — the template collides with the
  footer beyond that; by-category templates cap at 7. The budgets headline is "<on track> / <total>"
  (a row is on track when its projection, else its spend, is within the limit), never a summed money
  figure: budgets overlap (an "All" budget plus a category one), so a sum double counts.
- **Bars sit on the slots of the FULL window** (`slotCount` / `slotLabels` on the spending data):
  early in a period the bars keep their normal width and future slots stay empty — only elapsed
  buckets are drawn. Buckets are days (<= 45 days), weeks (<= 180 days) or months (longer, localised
  month names); a custom title carries the year when the range is not entirely in the current year.
- **Safe-to-spend obligations match `computeSafeToSpend`** (subscriptions + recurring + goals, no
  buffer), so wallet - obligations + income = spendable. The days-left line uses CLDR plural forms
  (`chartDaysLeft`), never "1 days".
- **Income vs expense** (Pro): always the last 6 financial months ending with the current one (the
  period is ignored); income bar + expense bar + a net label per month, headline = 6-month net.
  Rules mirror the app's `monthlyCashFlow`: expenses drop deleted/planned/split-receivable; incomes
  drop deleted/split-receivable only. **Debt incomes DO count** (the app counts them; excluding by
  `isDebt` is forbidden by the expense-filters rule), so the chart agrees with Analytics. Linked
  refund incomes are excluded from income and netted from expenses in the refund's month (raw
  expense can go negative: the bar is drawn at 0 but net and headline use the raw value). A plain
  account transfer never creates an `Income`; an opted-in `countAsIncome` transfer leg counts. Months
  before the account's first transaction are not drawn; all six empty -> `no_data`.
- **Top merchants** (Pro, period-aware): grouping mirrors the app's `groupMerchants` (key
  `trim().toLowerCase()`, label = most common spelling), top 6 + "Other", labels through
  `truncateLabel`. Merchant-less spend is excluded from the ranking and shown as one footnote
  ("no merchant: X"); only-merchantless data is `no_data`. Refunds are not netted (as in the app).
  `merchant` is encrypted at tier 1, hence the `encrypted_names` refusal.
- **Spending calendar** (Pro): one month as a Mon-Sun week grid, `this_month`/`last_month` (any other
  period maps to this month). Future days of the running month are outline cells, never a colour and
  never zero spend; rows after today are never read. Headline = the most expensive weekday.
- **Category trends** (Pro, period ignored): up to 6 top parent categories over the last 6 financial
  months, sparkline + latest-month amount + change vs the previous months. **The change compares
  same elapsed days** (the running month against the same number of days of the earlier months), not a
  partial month against full ones. Fewer than 2 drawn months -> `no_data`.
- **Upcoming charges** (Pro, period ignored): the next 30 days of subscriptions and recurring series,
  from the SAME obligations loader as `SafeToSpendService` (same which-rows-count rules), over a
  30-day **UTC** window; a weekly subscription appears once per occurrence; <= 7 rows then "+N more";
  headline = 30-day total with `fxApproximate`.
- **Member split** (Pro, period-aware): spend per member, **payer = `paidByUserId ?? userId`** (a trip
  expense is attributed to who paid, not who typed it). Only for shared/business/trip accounts with
  >= 2 members; a personal account gets the `not_shared` refusal BEFORE any expense read — never a
  one-bar chart.
- **Goals & debts** (Pro, period ignored): active goals (<= 4, bar capped at 100% so a goal at 120%
  draws full) and open debts (lent vs borrowed totals, top 3 counterparties by remaining amount;
  remaining = amount - repayments, a fully repaid debt is not listed). A block with no rows is omitted;
  neither -> `no_data`.
- **Slack is DM-only**: the channel id must start with `D`; anything else fails closed.
- **Rate limit**: 10 renders per 10 minutes per user, failing closed (`rate_limited`) when Redis
  errors, as `CacheService.incrementWindow` requires.
- **Fonts and emoji**: resvg ignores `font-feature-settings`/`font-variant-numeric`, so digits are
  proportional Inter, not tabular. Inter has no emoji, so emoji are stripped from category and
  budget labels before drawing.
- **Bot handlers catch `getChart` throws** and reply with a generic "could not draw the chart" text.
- **A stats handler never imports a chart sender file that imports the bot service.**
  `telegram-bot.service.ts` imports the stats handler, and `TelegramChartSender` imports
  `TelegramBotService`; a helper living in the sender file closed that loop, left the constructor
  param `undefined` at decoration time, and Nest refused to boot
  (`TelegramChartSender (ChartSenderRegistry, ?)`). Shared pure helpers live in leaf files
  (`telegram/charts/telegram-keyboard.ts`, `slack/charts/slack-target.ts`). Only specs that boot
  `AppModule` (e.g. `public-api/docs`) catch this — the module's own unit specs mock the graph and pass.
- **The cache key normalises the period** for charts that ignore it (`any`) and maps the calendar's
  non-month periods to `this_month` (`cachePeriod` in `charts.service.ts`), so equivalent requests share one entry.
- **`cha:` / `cha--` / `cha_` callbacks** belong to the ad-hoc chart alternatives (not `ca`, the chat-action
  confirm); see [adhoc-charts](adhoc-charts.md).
- **A group tap on Telegram that is already shown** answers Telegram's "message is not modified" with
  nothing (no new photo, no render).

## Known gaps
- The `category_trends` layout is tight (six sparkline rows with amount and change); long names are truncated.
- Safe-to-spend labels are truncated at 20 characters ("Oczekiwane wpły…").
- The month axis is fixed at 30 days, so a 31-day month ends at "30".
- Budget and wallet writes do not bust the chart cache, nor do bulk income updates
  (`income-bulk.service.ts`) or linking/unlinking a refund (`income-refund.service.ts`); single
  expense and income writes do. A chart can be up to 10 minutes stale, including after an account
  moves to `encryptionTier >= 2`.
- `income_vs_expense` bars differ from the app's earned-vs-spent chart once linked refunds exist
  (the bot nets refunds out of income and expense; the app does not), but the net is identical.
- In a Telegram group, another linked user tapping the picker replaces the shared message with
  their own chart (their own data only).
- Typed synonyms other than the fixed words ("stats?", localised variants) fall through to AI chat.

## History
Design: `docs/superpowers/specs/2026-11-29-bot-charts-design.md` (with an "Amendments during
implementation" section). Related: [chat-architecture](chat-architecture.md),
[telegram-bot](../telegram-bot.md), [whatsapp-bot](../whatsapp-bot.md), [slack-bot](../slack-bot.md),
[safe-to-spend](safe-to-spend.md). [ABA-863](https://github.com/micode-ai/ai-budget-assistant/issues/901). Charts 6–7 (income vs expense, top merchants): [ABA-864](https://github.com/micode-ai/ai-budget-assistant/issues/902). Charts 8–12 and the grouped picker: [ABA-865](https://github.com/micode-ai/ai-budget-assistant/issues/903).
