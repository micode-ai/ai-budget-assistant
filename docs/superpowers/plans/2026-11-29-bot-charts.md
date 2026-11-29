# Bot Charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users get five analytics charts as PNG images inside the Telegram, WhatsApp and Slack bots, on demand via `/stats` buttons or a chat request.

**Architecture:** A new `apps/api/src/modules/charts/` module: pure aggregation (app-identical spend rules) → pure SVG templates in style B → `@resvg/resvg-js` PNG → Redis cache → a `ChartSender` registry with one sender per bot. Two triggers share one `ChartsService.getChart()`: a `/stats` command (no model) and a `show_chart` AI read tool whose result carries an `attachment` the bot chat handlers send.

**Tech Stack:** NestJS 10, Prisma 5, Redis (`CacheService`), `@resvg/resvg-js`, Inter TTF from `@expo-google-fonts/inter` (already used by `reports/generators/pdf-generator.ts`), Telegraf, WhatsApp Cloud API client, Slack WebClient, Jest.

**Spec:** `docs/superpowers/specs/2026-11-29-bot-charts-design.md` — read it first; this plan does not repeat its rationale.

## Global Constraints

- Image: one **1080×1350 PNG**, style B (palette, gradient `#FFB36B`→`#E5486B`, background radial `#2A1E3F`→`#0E0F17`, text colours) exactly as in the spec's "Visual style B" section.
- Charts and tiers: `spending_period` (Free), `month_vs_month` (Pro), `by_category` (Free), `budgets` (Pro), `safe_to_spend` (Pro). Custom date range: Pro/Business only. Tier is the **asking user's**, checked **before** the cache.
- Periods: `this_week`, `this_month`, `last_month`, `last_3_months`, `custom`. `month_vs_month` and `safe_to_spend` ignore the period.
- Spend rules = the app's Analytics screen: exclude `isDeleted`, `isPlanned`, `isSplitReceivable`; split attribution via `attributeToCategories` (`common/utils/category-attribution.ts`); refund netting via `common/utils/refund-netting.ts`; subcategories rolled into the parent; convert every amount to `user.currencyCode` via `common/utils/fx.ts`, unknown-rate rows excluded and `fxApproximate` drawn as an "≈" footnote. `analytics.service.ts` is **not** modified.
- Movement dates are `@db.Date` (UTC-midnight date-only), so a row's day is its UTC date (same as mobile `localDayKey`); the user's `timezone` decides only "today" and period boundaries.
- Encryption: `encryptionTier >= 2` → no chart (text reply); `encryptionTier == 1` → `by_category` and `budgets` refused with a text reply, others drawn. Never draw ciphertext.
- Empty data (no rows in the window; `safe_to_spend` with `isBalanceUnset`) → text reply, no image.
- No numbers from the model: `show_chart` arguments are enums + optional ISO dates.
- Cache: `chart:{accountId}:{currency}:{lang}:{type}:{period}[:{start}:{end}]`, TTL 600 s, busted in `invalidateExpenseChatCache`. Rate limit: 10 renders / 600 s per user via `CacheService.incrementWindow` (cache hits don't count). Render queue concurrency 1.
- No runtime import of `@budget/shared-utils` in `apps/api/src` (ABA-317); no relative import from `apps/api/src` into `packages/` or `apps/` (ABA-751); `@resvg/resvg-js` must not end up nested under `apps/api/node_modules/` in the lockfile (ABA-810).
- All user-facing copy in all 11 locales (`en de es fr pl ru ua be nl pt br`); bot copy in `common/bot-i18n/shared-messages.ts`; labels drawn on the image in `modules/charts/chart-labels.ts`.
- User strings drawn into SVG (category/budget names) are XML-escaped and truncated to 22 chars with "…".
- Mid-flow bot state in Redis only; WhatsApp callback ids use `--`; Slack DMs only; WhatsApp webhook ACK-before-work unchanged.
- Commit messages: `ABA-<N> …` (one issue for the feature, created at the end by `finish-aba-task`; squash to one commit before push per repo practice — ask before pushing).

## Review Focus

1. A period with no spend (new user, empty `last_month`) → localised "not enough data" text, never a chart of zeros. Test in Task 5.
2. Category or budget names with `<`, `&`, emoji or 60+ characters → escaped and truncated, image still renders. Test in Task 3.
3. Rows in a currency with no exchange rate → excluded from totals, "≈" footnote drawn, nothing summed unconverted. Test in Task 4.
4. A user hammering `/stats` buttons → cache hits are free, the 11th render inside 10 minutes gets a "too many charts, try again shortly" reply, renders never run in parallel. Test in Task 6.
5. Telegram button tapped on a picker message too old to edit (`editMessageMedia` throws) → a new photo message is sent instead of an error. Test in Task 7.

---

### Task 1: Renderer — `@resvg/resvg-js` + font + `ChartRenderService`

**Files:**
- Modify: `package.json` / `package-lock.json` (install at the workspace root: `npm install @resvg/resvg-js --legacy-peer-deps -w apps/api`), `apps/api/package.json`
- Create: `apps/api/src/modules/charts/chart-render.service.ts`
- Create: `apps/api/src/modules/charts/charts.module.ts` (registers providers; imported in `app.module.ts`)
- Test: `apps/api/src/modules/charts/chart-render.service.spec.ts`

**Interfaces:**
- Produces: `ChartRenderService.renderPng(svg: string): Promise<Buffer>` — 1080 px wide, fonts `FONT_REGULAR`/`FONT_BOLD` (import from `reports/generators/pdf-generator.ts`, do not re-resolve), `loadSystemFonts: false`, `defaultFontFamily: 'Inter'`; a module-level promise chain serialises calls (concurrency 1).

- [ ] **Step 1: Write the failing tests** — `renders a 1080×1350 PNG`: render `<svg width="1080" height="1350">…<text font-family="Inter">Zażółć Ёж ₴</text></svg>`, assert the buffer starts with the PNG signature `89 50 4E 47` and IHDR width 1080 / height 1350 (bytes 16–23). `serialises renders`: start two renders with a spy on the internal rasterise call; assert the second starts after the first resolves.
- [ ] **Step 2: Run** `cd apps/api && npx jest src/modules/charts/chart-render` — Expected: FAIL (module missing).
- [ ] **Step 3: Install the dependency and implement** `ChartRenderService`; add `ChartsModule` to `AppModule` imports.
- [ ] **Step 4: Verify the lockfile guard** — `grep -n '"apps/api/node_modules/' package-lock.json` must show no `@resvg` entry; verify the musl prebuilt is in the lockfile (`@resvg/resvg-js-linux-x64-musl`).
- [ ] **Step 5: Run** the spec — Expected: PASS. Then `npx tsc --noEmit -p apps/api/tsconfig.json` — Expected: no errors.
- [ ] **Step 6: Verify in the production image** — `docker build -f docker/Dockerfile.api --target runner -t charts-check .` then `docker run --rm charts-check node -e "require('@resvg/resvg-js')"` — Expected: exits 0.
- [ ] **Step 7: Commit** `ABA-<N> Charts: resvg renderer`.

### Task 2: Style-B theme, chart labels, `spending_period` template

**Files:**
- Create: `apps/api/src/modules/charts/chart-types.ts`
- Create: `apps/api/src/modules/charts/templates/theme.ts` (palette, gradients, glow filter, footer, header, `escapeXml`, `truncateLabel`, `formatAmount`)
- Create: `apps/api/src/modules/charts/chart-labels.ts` (11 locales)
- Create: `apps/api/src/modules/charts/templates/spending-period.svg.ts`
- Test: `apps/api/src/modules/charts/templates/spending-period.svg.spec.ts`

**Interfaces:**
- Produces in `chart-types.ts`:
  ```ts
  export type ChartType = 'spending_period' | 'month_vs_month' | 'by_category' | 'budgets' | 'safe_to_spend';
  export type ChartPeriod = 'this_week' | 'this_month' | 'last_month' | 'last_3_months' | 'custom';
  export interface ChartRequest { type: ChartType; period: ChartPeriod; startDate?: string; endDate?: string }
  export interface ChartContext { lang: string; currency: string; locale: string; fxApproximate: boolean }
  export interface SpendingPeriodData { kind: 'spending_period'; title: string; total: number; changePct: number | null; buckets: { label: string; amount: number; isToday: boolean }[]; average: number; bucket: 'day' | 'week' }
  export interface MonthVsMonthData { kind: 'month_vs_month'; currentLabel: string; previousLabel: string; currentCumulative: number[]; previousCumulative: number[]; dayOfMonth: number; currentTotal: number; previousToSameDay: number }
  export interface ByCategoryData { kind: 'by_category'; title: string; total: number; rows: { name: string; amount: number; pct: number }[] } // ≤ 7 rows, last may be "Other"
  export interface BudgetsData { kind: 'budgets'; rows: { name: string; spent: number; limit: number; projected: number; elapsedFraction: number }[] }
  export interface SafeToSpendData { kind: 'safe_to_spend'; wallet: number; obligations: number; expectedIncome: number; spendable: number; perDay: number; daysLeft: number }
  export type ChartData = SpendingPeriodData | MonthVsMonthData | ByCategoryData | BudgetsData | SafeToSpendData;
  export type ChartRefusal = 'no_data' | 'tier_required' | 'encrypted_full' | 'encrypted_names' | 'balance_unset' | 'rate_limited';
  ```
- Produces: `chartLabel(lang: string, key: ChartLabelKey, params?: Record<string,string>): string` (falls back to `en`); `buildSpendingPeriodSvg(data: SpendingPeriodData, ctx: ChartContext): string` (1080×1350).

- [ ] **Step 1: Write the failing tests** — `draws one bar per bucket and highlights today in white` (count `<rect data-bar` = buckets.length; the `isToday` one has `fill="#FFFFFF"`); `headline carries the formatted total` (`formatAmount(3735, 'PLN', 'pl-PL')` appears, e.g. `3735,00 zł`); `average line labelled in the user's language` (`ru` → label text from `chart-labels.ts`); `fxApproximate draws the ≈ footnote`; `escapes the title`. Plus a `chart-labels` parity test: every key present in all 11 locales.
- [ ] **Step 2: Run** `npx jest src/modules/charts/templates src/modules/charts/chart-labels` — Expected: FAIL.
- [ ] **Step 3: Implement** theme + labels + template. `formatAmount` uses `Intl.NumberFormat(locale, { style: 'currency', currency })` with the app's locale mapping (`br` → `pt-BR`, via `common/utils/app-locale.ts`); x-axis shows 4–5 tick labels only; no gridlines.
- [ ] **Step 4: Run** — Expected: PASS. Render one fixture through `ChartRenderService` to `apps/api/tmp/spending-period.png` (gitignored) and eyeball it against the spec's style B.
- [ ] **Step 5: Commit** `ABA-<N> Charts: style B theme and spending-period template`.

### Task 3: Remaining templates — `month_vs_month`, `by_category`, `budgets`, `safe_to_spend`

**Files:**
- Create: `apps/api/src/modules/charts/templates/{month-vs-month,by-category,budgets,safe-to-spend}.svg.ts`
- Create: `apps/api/src/modules/charts/templates/index.ts` — `buildChartSvg(data: ChartData, ctx: ChartContext): string` (exhaustive switch on `data.kind`)
- Test: one `*.svg.spec.ts` per template

**Interfaces:**
- Consumes: Task 2 types, theme, labels.
- Produces: `buildChartSvg`.

- [ ] **Step 1: Write the failing tests** —
  - month_vs_month: two `<path>` series, previous one `stroke-dasharray`, current one uses the gradient + glow filter, end dot at `dayOfMonth`.
  - by_category: rows rendered in the given order, each with amount and `pct%`; a name `'<Jedzenie & napoje> 🍕 bardzo długa nazwa kategorii'` appears escaped and truncated to 22 chars + `…`; no raw `<J` in the output.
  - budgets: a row with `spent > limit` uses the danger colour; a "today" marker at `elapsedFraction`; a projection tick at `projected/limit`.
  - safe_to_spend: four waterfall bars in order wallet → −obligations → +income → =spendable; headline is `perDay`, sub-line contains `daysLeft`.
  - index: `buildChartSvg` dispatches every kind (type-level exhaustiveness via `never`).
- [ ] **Step 2: Run** `npx jest src/modules/charts/templates` — Expected: FAIL.
- [ ] **Step 3: Implement** the four templates.
- [ ] **Step 4: Run** — Expected: PASS; render each fixture to `apps/api/tmp/` and eyeball.
- [ ] **Step 5: Commit** `ABA-<N> Charts: month, category, budget and safe-to-spend templates`.

### Task 4: Pure aggregation with the app's spend rules

**Files:**
- Create: `apps/api/src/modules/charts/chart-aggregation.util.ts`
- Test: `apps/api/src/modules/charts/chart-aggregation.util.spec.ts`
- Test: `apps/mobile/src/features/analytics/__tests__/chartAggregationParity.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface ChartExpenseRow { id: string; amount: number; currencyCode: string; date: Date; categoryId: string | null; splits: { categoryId: string | null; amount: number }[] }
  export interface ChartRefundRow { amount: number; currencyCode: string; date: Date; expense: ChartExpenseRow } // shape adapted from refund-netting.ts RefundRow
  export function dayKeyOf(date: Date): string                                   // UTC date of a @db.Date value
  export function convertRows<T extends { amount: number; currencyCode: string }>(rows: T[], base: string, rates: Record<string, number> | null): { rows: T[]; fxApproximate: boolean }
  export function bucketByDay(rows: ChartExpenseRow[], refunds: ChartRefundRow[], from: string, to: string): Map<string, number>   // net of refunds, keys from..to inclusive, zeros filled
  export function totalsByParentCategory(rows: ChartExpenseRow[], refunds: ChartRefundRow[], parentOf: (id: string) => string | null): Map<string | null, number>
  export function topWithOther(totals: Map<string | null, number>, names: (id: string | null) => string, otherLabel: string, max = 6): { name: string; amount: number; pct: number }[]
  ```
  Callers pass rows already filtered (`isDeleted=false, isPlanned=false, isSplitReceivable=false`) — the filter lives in the Prisma `where` of Task 5.

- [ ] **Step 1: Write the failing tests** — `split expense attributes by splits` (100 with splits 60/40 → two categories); `subcategory rolls into its parent`; `refund nets in the refund's day and category`; `unknown-rate row is excluded and flags fxApproximate` (EUR row with `rates` lacking EUR); `bucketByDay fills empty days with 0`; `topWithOther keeps 6 + Other summing to the total, pct rounded to integers summing to 100`.
- [ ] **Step 2: Write the failing parity test** in mobile: the same fixture through `rollUpCategoryTotals` + `buildParentOf` (mobile) and through `totalsByParentCategory` (copied fixture expectations, not an import of API code — ABA-751 forbids the cross-import) must give equal parent totals; `localDayKey` and `dayKeyOf` agree on UTC-midnight dates. Keep the fixture in both specs and assert the same literal expected map in each.
- [ ] **Step 3: Run** `cd apps/api && npx jest chart-aggregation` and `cd apps/mobile && npx jest chartAggregationParity` — Expected: FAIL / PASS respectively (mobile side already exists).
- [ ] **Step 4: Implement** the util (reuse `attributeToCategories`, `attributeRefund`, `unitRate`/`applyUnitRate`).
- [ ] **Step 5: Run** both — Expected: PASS.
- [ ] **Step 6: Commit** `ABA-<N> Charts: aggregation with the app's spend rules`.

### Task 5: `ChartDataService` — periods, data loading, refusals

**Files:**
- Create: `apps/api/src/modules/charts/chart-period.util.ts`
- Create: `apps/api/src/modules/charts/chart-data.service.ts`
- Test: `chart-period.util.spec.ts`, `chart-data.service.spec.ts`

**Interfaces:**
- Consumes: Task 4 util; `BudgetsService.getProgress(accountId, id, anchorDay)` + `getAccountAnchorDay`; `SafeToSpendService.compute(accountId, userId, baseCurrency)`; `loadRefundsInRange` (refund-netting); `getRatesSafe` + the existing `ExchangeRateService`; financial-month helpers in `common/utils/financial-month.ts`.
- Produces:
  ```ts
  export function resolveWindow(req: ChartRequest, now: Date, timezone: string, anchorDay: number | null): { from: string; to: string; prevFrom: string; prevTo: string; bucket: 'day' | 'week' } // week buckets when > 45 days; week starts Monday
  export class ChartDataService {
    load(input: { accountId: string; userId: string; currency: string; lang: string; timezone: string; encryptionTier: number; req: ChartRequest }): Promise<{ data: ChartData; fxApproximate: boolean } | { refusal: ChartRefusal }>
  }
  ```

- [ ] **Step 1: Write the failing period tests** — `this_week` in `Europe/Warsaw` at Sunday 23:30 local includes that Sunday; `this_month` with anchorDay 25 uses the financial month; `last_3_months` uses week buckets; `custom` passes dates through.
- [ ] **Step 2: Write the failing service tests** (mocked Prisma/services) — `encryptionTier 2 → { refusal: 'encrypted_full' }` for every type; `encryptionTier 1 → encrypted_names for by_category and budgets, data for spending_period`; `no rows → no_data`; `safe_to_spend with isBalanceUnset → balance_unset`; `the expense where excludes isDeleted, isPlanned, isSplitReceivable and filters accountId`; `spending_period changePct compares against the previous equal window`; `budgets maps getProgress + projection, at most 7 rows`.
- [ ] **Step 3: Run** — Expected: FAIL.
- [ ] **Step 4: Implement** `resolveWindow` and `ChartDataService`.
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** `ABA-<N> Charts: data service and period windows`.

### Task 6: `ChartsService` — tier gate, rate limit, cache, render

**Files:**
- Create: `apps/api/src/modules/charts/charts.service.ts`
- Modify: `apps/api/src/modules/expenses/expense-cache.util.ts` (add `cacheService.delByPrefix(\`chart:${accountId}:\`)`)
- Test: `apps/api/src/modules/charts/charts.service.spec.ts`

**Interfaces:**
- Consumes: Tasks 1, 3, 5; `SubscriptionsService.getOrCreateSubscription(userId)`; `CacheService` (`get`/`set` with base64 PNG, `incrementWindow`).
- Produces:
  ```ts
  export const CHART_TIER: Record<ChartType, 'free' | 'pro'>;
  export type ChartOutcome = { ok: true; png: Buffer; caption: string } | { ok: false; refusal: ChartRefusal };
  export class ChartsService { getChart(userId: string, accountId: string, req: ChartRequest): Promise<ChartOutcome> }
  ```
  `caption` = one short deterministic line from `chart-labels.ts` (e.g. headline total + period), ≤ 200 chars.

- [ ] **Step 1: Write the failing tests** — `free user asking month_vs_month → tier_required, before any cache read`; `free user asking custom period → tier_required`; `cache hit returns without render or rate-limit increment`; `11th uncached render in the window → rate_limited`; `refusals from ChartDataService pass through and are not cached`; `cache key includes currency, lang, type, period and custom dates`; `invalidateExpenseChatCache deletes the chart: prefix` (in the existing expense-cache spec).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/modules/charts src/modules/expenses` — Expected: PASS.
- [ ] **Step 5: Commit** `ABA-<N> Charts: service with tier gate, cache and rate limit`.

### Task 7: Sender registry, bot copy, Telegram `/stats`

**Files:**
- Create: `apps/api/src/modules/charts/chart-sender.registry.ts`
- Modify: `apps/api/src/common/bot-i18n/shared-messages.ts` (keys below, 11 locales)
- Create: `apps/api/src/modules/telegram/charts/telegram-chart.sender.ts`, `apps/api/src/modules/telegram/handlers/stats.handler.ts`
- Modify: `apps/api/src/modules/telegram/telegram-bot.service.ts` (`this.bot.command('stats', …)`, callback routing for `st:` prefix, `sendChartPhoto`/`editChartPhoto` helpers next to `sendDigest`), `telegram.module.ts`, Telegram help text and BotFather command list in `helpers/i18n.ts`
- Test: `stats.handler.spec.ts`, `chart-sender.registry.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ChartChannel = 'telegram' | 'whatsapp' | 'slack';
  export interface ChartPickerButton { id: string; label: string }
  export interface ChartSender { readonly channel: ChartChannel; sendChart(target: string, png: Buffer, caption: string, buttons: ChartPickerButton[][]): Promise<void>; sendText(target: string, text: string): Promise<void> }
  export class ChartSenderRegistry { register(s: ChartSender): void; get(c: ChartChannel): ChartSender | undefined }
  export function refusalMessage(refusal: ChartRefusal, lang: string): string // in shared-messages via createBotT
  export function pickerButtons(lang: string, current: ChartRequest, tier: 'free' | 'pro' | 'business'): ChartPickerButton[][] // row 1: 5 types (Pro ones marked 🔒 for free), row 2: 4 preset periods
  ```
  Shared-messages keys: `chartsTitle`, `chartTypeSpending`, `chartTypeMonth`, `chartTypeCategory`, `chartTypeBudgets`, `chartTypeSafe`, `chartPeriodWeek`, `chartPeriodMonth`, `chartPeriodLastMonth`, `chartPeriod3Months`, `chartRefusalNoData`, `chartRefusalTier` (with the upgrade link), `chartRefusalEncryptedFull`, `chartRefusalEncryptedNames`, `chartRefusalBalanceUnset`, `chartRefusalRateLimited`, `chartHelpLine`.
  Callback data: `st:<typeIdx>:<periodIdx>` (≤ 64 bytes); state needs no Redis because the callback carries it.

- [ ] **Step 1: Write the failing tests** — `/stats sends spending_period/this_month with the picker`; `a type button re-renders via editMessageMedia on the same message`; `editMessageMedia throws → falls back to a new photo` (Review Focus 5); `refusal → text reply from refusalMessage, no photo`; `viewer can use /stats`; `unlinked user gets the link prompt`; shared-messages parity: every new key in all 11 locales.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** registry, copy, Telegram sender (`sendPhoto({ source: png }, { caption, parse_mode: 'HTML', reply_markup })`) and handler; the sender registers itself in `onModuleInit` like `TelegramDigestSender`.
- [ ] **Step 4: Run** `npx jest src/modules/telegram src/modules/charts src/common/bot-i18n` — Expected: PASS.
- [ ] **Step 5: Commit** `ABA-<N> Charts: sender registry and Telegram /stats`.

### Task 8: WhatsApp `stats`

**Files:**
- Modify: `apps/api/src/modules/whatsapp/whatsapp-client.service.ts` (add `sendImage(to: string, mediaId: string, caption: string): Promise<string | undefined>`)
- Create: `apps/api/src/modules/whatsapp/charts/whatsapp-chart.sender.ts`, `apps/api/src/modules/whatsapp/handlers/stats.handler.ts`
- Modify: `whatsapp-bot.service.ts` (`case 'stats'` next to `case 'digest'`; callback prefix `st--`), `whatsapp.module.ts`, WhatsApp help text
- Test: `stats.handler.spec.ts`

**Interfaces:**
- Consumes: Tasks 6–7. Picker: chart type via `sendList` (5 rows), period via `sendList` (4 rows) — `sendButtons` caps at 3. Callback ids `st--t--<typeIdx>--<periodIdx>` / `st--p--<typeIdx>--<periodIdx>`. Each pick sends a new image (no edit in WhatsApp).

- [ ] **Step 1: Write the failing tests** — `stats keyword → uploadMedia('image/png') then sendImage then the two lists`; `list reply st--t--2--1 renders by_category/this_month`; `refusal → sendText only`; `upload failure → refusal-style text "couldn't send the chart", logged with logFireAndForget`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/modules/whatsapp` — Expected: PASS.
- [ ] **Step 5: Commit** `ABA-<N> Charts: WhatsApp stats`.

### Task 9: Slack `stats`

**Files:**
- Modify: `apps/api/src/modules/slack/slack-client.service.ts` — generalise `uploadAudio` into `uploadFile(teamId, channelId, file: Buffer, filename: string, text: string)`; keep `uploadAudio` as a thin wrapper (digest unchanged)
- Create: `apps/api/src/modules/slack/charts/slack-chart.sender.ts`, `apps/api/src/modules/slack/handlers/stats.handler.ts`
- Modify: Slack command routing (`stats` beside `digest`), interactivity routing for `st_` action ids, `slack.module.ts`, Slack help text
- Test: `stats.handler.spec.ts`

**Interfaces:**
- Consumes: Tasks 6–7. Upload the PNG with the caption as `initial_comment`, then `sendButtons` with the picker (action ids `st_<typeIdx>_<periodIdx>`). DM channels only — refuse in channels with the existing "DM only" pattern.

- [ ] **Step 1: Write the failing tests** — `stats in a DM → uploadFile(png, 'chart.png') + picker buttons`; `button st_0_2 renders spending_period/last_month`; `stats in a channel → no upload`; `uploadAudio still uploads digest.ogg` (regression).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/modules/slack` — Expected: PASS.
- [ ] **Step 5: Commit** `ABA-<N> Charts: Slack stats`.

### Task 10: `show_chart` AI tool and the chat attachment

**Files:**
- Modify: `apps/api/src/modules/ai/services/ai-tool-schemas.ts` (schema), `ai-tools.service.ts` (`case 'show_chart'`), new provider `apps/api/src/modules/ai/services/ai-chart-tools.service.ts`
- Modify: `packages/shared-types/src/dto/ai.ts` — add `'show_chart'` to `ChatActionType`; `ChatResponse.attachment?: { kind: 'chart'; request: ChartRequest }` (type-only; mirror `ChartRequest` there and import it as a type in the API)
- Modify: `apps/api/src/modules/ai/services/chat.service.ts` (read action returns the attachment; NOT cached by the 10-min chat read cache — the chart cache already covers it)
- Modify: the three bot `handlers/chat.handler.ts` — when `response.attachment` is set, call `ChartsService.getChart` and send through the channel's `ChartSender` after the text
- Modify: CLAUDE.md "AI functions" list (add `show_chart`) and the API modules list (add `charts`)
- Test: `ai-chart-tools.service.spec.ts`, additions to `ai-tools.service.spec.ts` and the Telegram `chat.handler` spec

**Interfaces:**
- Schema: `show_chart({ type: ChartType enum, period: ChartPeriod enum, startDate?: 'YYYY-MM-DD', endDate?: 'YYYY-MM-DD' })`. Tool description: pick the chart, never state numbers that are not in the returned summary.
- Handler returns `{ summary: string; attachment: { kind: 'chart'; request } }`; `summary` is deterministic text from `ChartDataService` (total and period) or the refusal text.

- [ ] **Step 1: Write the failing tests** — `show_chart is not in AI_WRITE_ACTION_TYPES` (viewers may use it); `executeAction('show_chart') returns attachment with the validated request`; `invalid enum → error result, no attachment`; `encryptionTier >= 2 never reaches the tool` (existing fixed reply still wins); `Telegram chat handler sends the photo after the text when attachment is present`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/modules/ai src/modules/telegram src/modules/whatsapp src/modules/slack` and `npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `ABA-<N> Charts: show_chart AI tool`.

### Task 11: Docs, user help, end-to-end check

**Files:**
- Create: `docs/wiki/features/bot-charts.md` (template from `finish-aba-task`; Invariants: numbers never from the model, tier before cache, app spend rules, encryption refusals, cache bust); link from `docs/wiki/index.md` (Bots hub) and from `telegram-bot.md`, `whatsapp-bot.md`, `slack-bot.md`
- Modify: `user_docs/<lang>/22-telegram-bot.md` and the WhatsApp/Slack bot sections, all 11 locales; `npm run generate:help`; rebuild the public help site and landing per `docs/wiki/features/help-content-pipeline.md` (`git add -f` the generated pages)
- Modify: `docs/wiki/log.md` (one line)

- [ ] **Step 1: Write the docs and user help; regenerate.**
- [ ] **Step 2: Run** `python scripts/wiki-lint.py` — Expected: `no findings`.
- [ ] **Step 3: Run the whole API suite** `cd apps/api && npx jest` and `npm run typecheck` — Expected: all pass.
- [ ] **Step 4: Manual check against a dev bot** — `/stats` in Telegram: all 5 types × the 4 periods on a Pro test account, a free test account (two charts + 🔒 replies), an empty account (no-data text). Save the five PNGs and show them to the owner for the style check.
- [ ] **Step 5: Run `finish-aba-task`** (creates the ABA issue, squashes to one commit). Ask the owner before pushing.
