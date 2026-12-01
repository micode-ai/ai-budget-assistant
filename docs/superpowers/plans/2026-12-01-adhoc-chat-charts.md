# Ad-hoc charts from a question — MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `draw_chart` AI tool that turns questions like "pie chart of what I spent on the renovation", "how much do I spend at Biedronka per month", "coffee by week as a line" or "my income by category this year" into a correct chart — a PNG in the bots, a native card with a Share button in the app.

**Architecture:** The model fills a narrow spec (enums + the user's raw subject word). The server resolves the subject to a project / category / tag / merchant of the account, or falls back to semantic search over descriptions and receipt lines; loads expenses or incomes with the bot-charts spend rules; aggregates into one series; and either returns it as data (app) or renders it through the existing SVG → resvg → PNG pipeline (bots, share).

**Tech Stack:** NestJS 10, Prisma 5, OpenAI function calling, resvg (existing `ChartRenderService`), Expo / React Native, react-native-gifted-charts (existing `interactive-charts`), Jest.

**Spec:** `docs/superpowers/specs/2026-12-01-adhoc-chat-charts-design.md` — MVP = phase 1 as widened on 2026-12-01.

## Global Constraints

- Numbers never come from the model: tool params are enums + `subject` string only; no amount, id, colour or slice count is accepted.
- MVP enums (the schema lists exactly these): measure `expense | income`; subjectKind `auto | project | category | tag | merchant | text`; groupBy `category | subcategory | merchant | day | week | month`; form `pie | bar | line`; period `this_week | this_month | last_month | last_3_months | this_year | all_time | custom`. `item`/`weekday`/`member` and bot alternative buttons are phase 2; comparisons are a separate task.
- Form matrix: category/subcategory/merchant → pie or bar (never line); day/week/month → bar or line (never pie). Invalid pairs are coerced to the default (pie for name groupings, bar for time groupings) and reported in `appliedForm`.
- Expense spend rules = bot charts: `isDeleted=false, isPlanned=false, ...EXCLUDE_SPLIT_RECEIVABLE`; split attribution via `attributeToCategories`; refunds netted (not for merchant grouping and not for text subjects); FX via `common/utils/fx.ts`, unknown rate → row dropped + `fxApproximate`; never filter on `isDebt`.
- Income rules = `ChartDataService.loadIncomes`: `isDeleted=false, ...EXCLUDE_SPLIT_RECEIVABLE, ...EXCLUDE_REFUND_INCOME`. Income has no merchant: a merchant subject → `no_data`; groupBy `merchant` → coerced to `category`. Category matching for income uses `type: 'income'` categories only, for expense `type: 'expense'`.
- Subject precedence: project → category (parent includes children) → tag → merchant → text. Exact normalised match beats substring. Levels are never merged. On the merchant level all substring matches are unioned (one store, several spellings); on the other levels > 1 match → clarification.
- Text subject: units from `buildSearchUnits` (itemised receipt → only matched lines), semantic filter (model returns integer indices; substring union; model failure → substring only, never "everything"). A matched line takes its expense's category for grouping.
- Pie: ≤ 6 slices + "Other" (`topWithOther`), slices < 2% fold into Other; total ≤ 0 → `no_data`; one slice → regroup (subcategory/category → merchant for expenses; → month for income), reported in `appliedGroupBy`. Time series draw only elapsed slots (`slotsOf` semantics); a future slot is never drawn as 0.
- Free tier: measure expense AND (no subject OR category subject) AND groupBy `category|subcategory` AND period `this_week|this_month`. Everything else → `tier_required`. Tier checked on the asking user BEFORE the cache.
- Encryption: `encryptionTier >= 2` → `encrypted_full`; tier 1 → `encrypted_names` unless (no subject AND groupBy is `day|week|month`).
- Rate limit: the shared `chart-rl:{userId}` window (10 / 600 000 ms, fail closed) for every computation and every PNG render; cache hits are free.
- Cache key prefix `chart:` (already busted by `invalidateExpenseChatCache`), TTL 600 s; a text subject keys on its normalised text, others on the resolved id.
- Row cap 5 000 (order date desc, `take: 5001`) and 1 500 search units; hitting either sets `truncated: true` and the caption says "based on the latest N".
- Labels in all 11 locales (`chart-labels.ts` LABELS parity; mobile `localeParity.test.ts`). Never `import` a runtime value from `@budget/shared-*` in `apps/api` (`import type` only).
- Local commits per task are fine; squash into one `ABA-{N} …` commit before any push; no push without the owner's OK.

## Review Focus

1. A project AND a category both named "Ремонт" → project drawn, category in `alternatives` (Task 3 test).
2. Subject typed with different case / spaces / emoji ("  ремонт 🔨") still matches "Ремонт" (Task 3 test).
3. A subject whose net spend is ≤ 0 (all refunded) → `no_data`, never an empty or one-slice pie (Task 4 test).
4. A free user asking for a project chart that a Pro member of the same account already cached → `tier_required` (Task 6 test).
5. A deleted project/tag, or one from ANOTHER account with the same name, is never matched; the semantic search never sees another account's rows (Tasks 3 and 4 tests).

---

### Task 1: Spec types and normalisation

**Files:**
- Create: `apps/api/src/modules/charts/adhoc/adhoc-chart.types.ts`, `apps/api/src/modules/charts/adhoc/adhoc-spec.util.ts`
- Test: `apps/api/src/modules/charts/adhoc/adhoc-spec.util.spec.ts`
- Modify: `packages/shared-types/src/dto/ai.ts` (mirror types, `'draw_chart'` in `ChatActionType`, `ChatAdhocChartAttachment` in `ChatAttachment`)
- Modify: `apps/api/src/modules/charts/charts.service.ts` (export `validCustom`, no behaviour change)

**Interfaces:**
- Produces (API copy and shared-types mirror, same shape):
  ```ts
  type AdhocMeasure = 'expense' | 'income';
  type AdhocSubjectKind = 'auto' | 'project' | 'category' | 'tag' | 'merchant' | 'text';
  type AdhocGroupBy = 'category' | 'subcategory' | 'merchant' | 'day' | 'week' | 'month';
  type AdhocForm = 'pie' | 'bar' | 'line';
  type AdhocPeriod = 'this_week' | 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all_time' | 'custom';
  interface AdhocChartSpec { measure: AdhocMeasure; subject?: string; subjectKind: AdhocSubjectKind;
    groupBy: AdhocGroupBy; form: AdhocForm; period: AdhocPeriod; startDate?: string; endDate?: string }
  interface AdhocSlice { label: string; amount: number; pct: number }
  type ResolvedKind = 'project' | 'category' | 'tag' | 'merchant' | 'text';
  interface AdhocSeries { measure: AdhocMeasure; form: AdhocForm; appliedForm: AdhocForm;
    appliedGroupBy: AdhocGroupBy; title: string; subjectLabel: string | null; subjectKind: ResolvedKind | null;
    total: number; currency: string; rows: AdhocSlice[] /* time groupings: chronological, elapsed slots only */;
    fxApproximate: boolean; truncated: boolean; matchedCount: number | null /* text subject only */;
    startDate: string; endDate: string; alternatives: { kind: ResolvedKind; name: string }[] }
  type AdhocOutcome = { ok: true; series: AdhocSeries }
    | { ok: false; refusal: ChartRefusal }
    | { ok: false; needsClarification: true; names: string[] };
  interface ChatAdhocChartAttachment { kind: 'adhoc_chart'; spec: AdhocChartSpec }
  ```
- Produces: `normalizeSpec(raw: Record<string, unknown>): AdhocChartSpec | null`; `adhocWindow(spec: AdhocChartSpec, now: Date, timezone: string, anchorDay: number | null, earliest: string | null): { from: string; to: string; bucket: 'day' | 'week' | 'month' }`.

- [ ] **Step 1: Write the failing tests** — `normalizeSpec`: unknown `groupBy` → `null`; missing `measure` → `'expense'`; missing `form` → `'pie'` for name groupings, `'bar'` for `day|week|month`; `pie`+`month` → `bar`; `line`+`category` → `pie`; income + `groupBy:'merchant'` → `category`; `subject` trimmed, empty → `undefined`, untranslated (`'ремонт'` stays), > 80 chars → 80; `custom` keeps dates, other periods drop them. `adhocWindow`: `this_year` on 2026-12-01 → `2026-01-01..2026-12-31`; `all_time` with `earliest:'2025-03-04'` → `2025-03-04..<today>`; `all_time` with `earliest:null` → this financial month; shared periods equal `resolveWindow({type:'by_category', period}, …)`; `bucket` = the groupBy for time groupings, else derived from the span (≤ 45 days day, ≤ 180 week, else month).
- [ ] **Step 2: Run** `cd apps/api && npx jest src/modules/charts/adhoc/adhoc-spec.util.spec.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the types and both functions, reusing `resolveWindow`/`todayKey` from `chart-period.util.ts`.
- [ ] **Step 4: Run** the spec — Expected: PASS. `npm run typecheck` — Expected: no errors.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: spec types and normalisation"` (add the new files first).

### Task 2: Extract the semantic expense filter into a shared module

**Files:**
- Create: `apps/api/src/modules/ai/semantic-filter/semantic-expense-filter.service.ts`, `semantic-filter.module.ts`
- Test: `apps/api/src/modules/ai/semantic-filter/semantic-expense-filter.service.spec.ts`
- Modify: `apps/api/src/modules/ai/services/chat.service.ts` (delegate `semanticFilterExpenses` to the new service; delete the private copy)
- Modify: `apps/api/src/modules/ai/ai.module.ts` (import `SemanticFilterModule`)

**Interfaces:**
- Consumes: `buildCandidateLines`, `parseMatchedIndices`, `deterministicMatchIndices`, `FilterExpense` from `ai/utils/semantic-filter.ts` (unchanged).
- Produces: `@Injectable() SemanticExpenseFilterService.filter(expenses: FilterExpense[], keyword: string): Promise<Set<string>>` — the exact current behaviour of `ChatService.semanticFilterExpenses` (same prompt, `resolveCheapModel()`, `logCacheUsage` tag `chat-semantic-filter`, substring union, model failure → substring only). Its own `OpenAI` client built the same way as `ChatService`'s. `SemanticFilterModule` imports nothing from `AiModule` or `ChartsModule` and exports the service.

- [ ] **Step 1: Write the failing tests** (mock OpenAI): empty input → empty set, no model call; model returns `{"indices":[2]}` + substring hit on 1 → `{id1,id2}`; model throws → substring matches only; model returns out-of-range indices → ignored.
- [ ] **Step 2: Run** `npx jest src/modules/ai/semantic-filter` — Expected: FAIL.
- [ ] **Step 3: Implement** by moving the method body; `ChatService` injects the service and calls `filter`.
- [ ] **Step 4: Run** `npx jest src/modules/ai` — Expected: PASS, every existing chat spec (line-item search, `get_expenses` keyword) unchanged.
- [ ] **Step 5: Commit** `git commit -m "ai: extract semantic expense filter into a shared module"`

### Task 3: Subject resolver

**Files:**
- Create: `apps/api/src/modules/charts/adhoc/chart-subject.resolver.ts`
- Test: `apps/api/src/modules/charts/adhoc/chart-subject.resolver.spec.ts`
- Modify: `apps/api/src/modules/charts/charts.module.ts` (provider)

**Interfaces:**
- Consumes: `AdhocMeasure`, `AdhocSubjectKind` (Task 1).
- Produces: `ChartSubjectResolver.resolve(accountId: string, measure: AdhocMeasure, subject: string | undefined, kind: AdhocSubjectKind): Promise<ResolvedSubject>`:
  ```ts
  type Alt = { kind: ResolvedKind; name: string };
  type ResolvedSubject =
    | { kind: 'none' }
    | { kind: 'project' | 'tag'; id: string; name: string; alternatives: Alt[] }
    | { kind: 'category'; ids: string[] /* + children */; name: string; alternatives: Alt[] }
    | { kind: 'merchant'; keys: string[] /* trim().toLowerCase() */; name: string; alternatives: Alt[] }
    | { kind: 'text'; text: string /* normalised */; name: string }
    | { kind: 'ambiguous'; names: string[] };
  ```
  and pure `normalizeName(s: string): string` (lowercase, trim, strip emoji/symbols, collapse spaces).

- [ ] **Step 1: Write the failing tests** (mock `PrismaService`): project + category both "Ремонт" → project, `alternatives:[{kind:'category',name:'Ремонт'}]`; `subjectKind:'category'` → category; categories "Ремонт кухни" + "Ремонт ванной", subject "ремонт" → `ambiguous` with both; exact "Ремонт" + substring "Ремонт авто" → exact wins; "  ремонт 🔨" matches "Ремонт"; parent "Дом" → `ids` = parent + children; `measure:'income'` queries categories with `type:'income'` only and never matches merchants; merchants "Biedronka 1234" + "BIEDRONKA WARSZAWA", subject "biedronka" → ONE `merchant` with both keys (not ambiguous), `name` = the most frequent spelling; nothing matches → `{kind:'text', text:'ремонт'}`; `subjectKind:'text'` skips the name levels; every Prisma query asserts `accountId` and `isDeleted: false`; no subject → `none`.
- [ ] **Step 2: Run** `npx jest src/modules/charts/adhoc/chart-subject.resolver.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** — `findMany` for projects, categories (`type` by measure), tags, scoped by `accountId`, `isDeleted:false`; merchants via `expense.groupBy({ by: ['merchant'], where: { accountId, isDeleted: false, merchant: { not: null } }, _count: true, take: 2000 })`. Match in memory on `normalizeName`; first level with a match decides.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: subject resolver"`

### Task 4: Loaders and aggregation

**Files:**
- Create: `apps/api/src/modules/charts/adhoc/adhoc-aggregation.util.ts`, `apps/api/src/modules/charts/adhoc/adhoc-loader.service.ts`
- Test: `apps/api/src/modules/charts/adhoc/adhoc-aggregation.util.spec.ts`, `adhoc-loader.service.spec.ts`
- Modify: `apps/api/src/common/utils/refund-netting.ts` (additively select `refundOfExpense.id` if absent)
- Modify: `apps/api/src/modules/charts/chart-data.service.ts` (make `slotsOf` and `periodTitle` reusable: move them to `chart-period.util.ts` as pure functions; existing specs stay green)
- Modify: `apps/api/src/modules/charts/charts.module.ts` (import `SemanticFilterModule`, provide the loader)

**Interfaces:**
- Consumes: `ResolvedSubject` (Task 3), `SemanticExpenseFilterService.filter` (Task 2), `buildSearchUnits`, `ChartExpenseRow`/`ChartRefundRow`, `convertRows`, `topWithOther`, `groupMerchantTotals`, `attributeToCategories`, `attributeRefund`.
- Produces:
  - `AdhocLoaderService.load(input: { accountId: string; currency: string; measure: AdhocMeasure; subject: ResolvedSubject; from: string; to: string }): Promise<AdhocLoaded>` where
    `AdhocLoaded = { units: AdhocUnit[]; refunds: ChartRefundRow[]; fxApproximate: boolean; truncated: boolean; earliest: string | null; matchedCount: number | null }` and
    `AdhocUnit = { expenseId: string; amount: number /* converted */; date: Date; categoryId: string | null; merchant: string | null; parts: { categoryId: string | null; amount: number }[] /* attributed, filtered to the subject */ }`.
    Expense `where` = `loadRange`'s plus: project → `projectExpenses: { some: { projectId, isDeleted: false } }`; tag → `expenseTags: { some: { tagId, isDeleted: false } }`; merchant → `merchant: { in: <original spellings> , mode: 'insensitive' }` (or the equivalent); income → the `loadIncomes` where plus `projectIncomes`/`incomeTags`. `orderBy: { date: 'desc' }, take: 5001`. Text → load the window with `items` (`description, canonicalName, totalPrice`), `buildSearchUnits` (cap 1 500), `filter(units, text)`, keep matched units only, no refunds. Refunds kept only when `refundOfExpense.id` is a loaded row (project/tag/category subjects); none for merchant/text/income.
  - `aggregateAdhoc(input: { loaded: AdhocLoaded; groupBy: AdhocGroupBy; slots: { start: string; label: string }[]; today: string; parentOf: (id: string) => string | null; categoryName: (id: string | null) => string; otherLabel: string }): { rows: AdhocSlice[]; total: number; appliedGroupBy: AdhocGroupBy }`.

- [ ] **Step 1: Write the failing tests** — aggregation: category subject, an 800 expense with 300 split into "Ремонт" contributes 300; `subcategory` groups by leaf inside `ids`; `category` rolls children into the parent; `merchant` uses the matched share (300, not 800); text subject, a 150 receipt with a matched 49.90 line contributes 49.90 under the expense's category; `week` produces one row per elapsed week slot, chronological, future slots absent; `day` same per day; 8 categories → 6 + Other; a 1.5% slice folds into Other; all-refunded → `rows: []`, `total: 0`; one slice + `subcategory` → `appliedGroupBy:'merchant'`; one slice for income → `month`; `pct` sums to 100. Loader (mocked Prisma + filter): project filter in `where`; 5001 rows → 5000 + `truncated`; refund of an expense outside the project dropped; text path passes only this account's units to `filter` and sets `matchedCount`; income path uses `EXCLUDE_REFUND_INCOME`.
- [ ] **Step 2: Run** `npx jest src/modules/charts` — Expected: new tests FAIL, existing ones PASS.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest src/modules/charts` — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: loaders and aggregation"`

### Task 5: SVG templates and labels

**Files:**
- Create: `apps/api/src/modules/charts/templates/adhoc-donut.svg.ts`, `adhoc-bars.svg.ts`, `adhoc-line.svg.ts`, `adhoc.ts` (dispatcher)
- Test: `adhoc-donut.svg.spec.ts`, `adhoc-bars.svg.spec.ts`, `adhoc-line.svg.spec.ts` beside them
- Modify: `apps/api/src/modules/charts/chart-labels.ts` (new keys, every locale in `LABELS`), `templates/theme.ts` (`COLORS.series` 7-colour array if absent)

**Interfaces:**
- Consumes: `AdhocSeries`; `svgOpen`, `header`, `footer`, `rankedRows`, `formatAmount`, `truncateLabel`, `escapeXml`, `COLORS`, `W`, `H`, `S`, `MARGIN`.
- Produces: `buildAdhocSvg(series: AdhocSeries, ctx: ChartContext): string` (pie → donut; bar + time grouping → vertical bars, as `spending-period.svg.ts`; bar + name grouping → `rankedRows`; line → polyline over the slots). Label keys: `adhocSubjectProject` ("Project “{{name}}”"), `adhocSubjectCategory`, `adhocSubjectTag`, `adhocSubjectMerchant`, `adhocSubjectText` ("“{{name}}” in descriptions and receipts"), `adhocAll` ("All spending"), `adhocAllIncome` ("All income"), `adhocBy_category`, `adhocBy_subcategory`, `adhocBy_merchant`, `adhocBy_day`, `adhocBy_week`, `adhocBy_month`, `adhocTruncated` ("Based on the latest {{n}}"), `adhocMatched` ("{{n}} purchases").

- [ ] **Step 1: Write the failing tests**: donut has one `<path data-slice="i">` and one legend row with `pct%` per row; a `<script>` label is escaped; a 40-char label is truncated; `truncated` renders `adhocTruncated`; month bars draw one `data-bar` per row; line draws one `<polyline>` with as many points as rows and no point for future slots; `fxApproximate` renders the footer note. The existing labels parity spec passes with the new keys in every locale.
- [ ] **Step 2: Run** `npx jest src/modules/charts/templates src/modules/charts/chart-labels` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Donut: arcs from cumulative `pct`, centre = formatted `total`, legend below. Title = `header(series.title, fmt(series.total))`.
- [ ] **Step 4: Run** — Expected: PASS; render each form once through `ChartRenderService` in the spec to prove resvg accepts it.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: donut, bar and line templates"`

### Task 6: `AdhocChartService` (gates, cache, data, PNG)

**Files:**
- Create: `apps/api/src/modules/charts/adhoc/adhoc-chart.service.ts`
- Test: `apps/api/src/modules/charts/adhoc/adhoc-chart.service.spec.ts`
- Modify: `charts.module.ts` (provide + export)

**Interfaces:**
- Consumes: Tasks 1, 3–5; `SubscriptionsService.getOrCreateSubscription`, `CacheService`, `BudgetsService.getAccountAnchorDay`, `ChartRenderService.renderPng`, `validCustom`.
- Produces: `getSeries(userId: string, accountId: string, spec: AdhocChartSpec): Promise<AdhocOutcome>`; `getPng(userId: string, accountId: string, spec: AdhocChartSpec): Promise<{ ok: true; png: Buffer; caption: string } | Exclude<AdhocOutcome, { ok: true }>>`; pure `isFreeSpec(spec: AdhocChartSpec, resolved: ResolvedSubject): boolean`.

- [ ] **Step 1: Write the failing tests**: order tier-precheck → custom validation → encryption → resolve → tier (needs the resolved kind) → cache → rate limit → load → aggregate. Free + project subject → `tier_required` and cache `get` never called; free + category + `this_month` + `category` → allowed; free + `last_month`, free + income, free + text → `tier_required`; tier 2 → `encrypted_full`; tier 1 + category/merchant/text subject → `encrypted_names`; tier 1 + no subject + `week` → allowed; `ambiguous` → `needsClarification` with no rate-limit hit; empty aggregation → `no_data`; key `chart:{acc}:{cur}:{lang}:{tz}:adhoc:{sha1(resolved spec)}` — "ремонт"/"Ремонт" resolving to one project share a key, a text subject keys on its normalised text; `incrementWindow` throwing → `rate_limited`; 11th computation → `rate_limited`; `getPng` on a cached series counts one hit and caches the PNG under `…:png`.
- [ ] **Step 2: Run** `npx jest src/modules/charts/adhoc/adhoc-chart.service.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** `title` = subject label + " · " + `adhocBy_*` + " · " + period title. PNG caption = `title · formatted total` (+ `adhocTruncated` / `adhocMatched`), ≤ 200 chars.
- [ ] **Step 4: Run** `npx jest src/modules/charts` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: service with gates and cache"`

### Task 7: `draw_chart` AI tool

**Files:**
- Modify: `apps/api/src/modules/ai/services/ai-tool-schemas.ts`, `ai-chart-tools.service.ts`, `ai-tools.service.ts` (case + `executeWithCache` bypass), `chat.service.ts` (~lines 496–520: narration + attachment), `ai.module.ts` (import `ChartsModule`)
- Test: `apps/api/src/modules/ai/services/ai-chart-tools.service.spec.ts` (create if absent) and the chat spec that covers `show_chart`

**Interfaces:**
- Consumes: `normalizeSpec` (Task 1), `AdhocChartService.getSeries` (Task 6).
- Produces: `AiChartToolsService.executeDrawChart(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>` → `success:true, data:{ series, attachment:{kind:'adhoc_chart', spec} }`; or `success:true, data:{ needsClarification:true, names }`; or `success:false, errorMessage: <refusal>, data:{ refusal }`.

- [ ] **Step 1: Write the failing tests**: invalid args → `success:false`; series result carries the attachment; clarification carries none; the schema enums equal the Global Constraints lists exactly; `draw_chart` is offered with and without `supportsChartAttachments`; bot narration JSON has `subjectLabel`, `appliedGroupBy`, `alternatives`, `matchedCount`, dates and NO `total`/`amount`/`rows`; app narration JSON has `total` + `currency`, no `rows`; `ChatResponse.attachment` set only on the bot path; `actionResult.data.series.rows` is present for the app.
- [ ] **Step 2: Run** `npx jest src/modules/ai/services` — Expected: FAIL.
- [ ] **Step 3: Implement.** Description (English): use for any chart about a subject (project, category, tag, store, or anything named in descriptions/receipts) or of income, or with a grouping/form the fixed `show_chart` types cannot express; pass `subject` exactly as the user wrote it; never state a figure not in the result; on `needsClarification` ask the user to choose among `names`; name the period only from the returned dates; offer `alternatives` in one sentence. Add to `show_chart`'s description: "for a specific subject or for income use draw_chart".
- [ ] **Step 4: Run** `npx jest src/modules/ai src/modules/public-api/docs` — Expected: PASS (the `public-api/docs` spec boots `AppModule`: proves no DI cycle).
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: draw_chart tool"`

### Task 8: Bots deliver the PNG

**Files:**
- Modify: `apps/api/src/modules/charts/chart-delivery.service.ts` (`deliverAdhoc`), `apps/api/src/modules/{telegram,whatsapp,slack}/handlers/chat.handler.ts` (`attachment.kind === 'adhoc_chart'` branch beside `'chart'`)
- Test: `apps/api/src/modules/charts/chart-delivery.service.spec.ts`

**Interfaces:**
- Consumes: `AdhocChartService.getPng` (Task 6), `ChartSenderRegistry`, `refusalMessage`.
- Produces: `deliverAdhoc(channel: ChartChannel, target: string, userId: string, accountId: string, spec: AdhocChartSpec, language: string): Promise<void>` — never throws; refusal → `sendText(refusalMessage(...))`; render error → `chartRenderFailed`; success → `sendChart(target, png, caption, [], language)`.

- [ ] **Step 1: Write the failing tests**: success → `sendChart` with `[]`; `tier_required` → refusal text; `getPng` throws → `chartRenderFailed`, no rethrow; `needsClarification` → nothing sent.
- [ ] **Step 2: Run** `npx jest src/modules/charts/chart-delivery.service.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**, add the three handler branches; check each `ChartSender.sendChart` with `[]` sends no empty keyboard / list / actions block and fix the sender if it would.
- [ ] **Step 4: Run** `npx jest src/modules/charts src/modules/telegram src/modules/whatsapp src/modules/slack` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: bot delivery"`

### Task 9: Share endpoint

**Files:**
- Create: `apps/api/src/modules/charts/charts.controller.ts`, `apps/api/src/modules/charts/dto/adhoc-chart.dto.ts`
- Test: `apps/api/src/modules/charts/charts.controller.spec.ts`
- Modify: `charts.module.ts` (controller; module imports per an existing controller that uses `AccountContextGuard`)

**Interfaces:**
- Consumes: `AdhocChartService.getPng`.
- Produces: `POST /api/v1/charts/adhoc/image`, `@UseGuards(JwtAuthGuard, AccountContextGuard)`, body `AdhocChartSpecDto` (`@IsIn` per enum, `@IsOptional() @IsString() @MaxLength(80) subject`, `@Matches(/^\d{4}-\d{2}-\d{2}$/)` dates). `image/png` via `@Res()` + `res.send(buffer)`. `tier_required` → 403 `{ code: 'TIER_REQUIRED' }` in the shape `SubscriptionTierGuard` uses; other refusals and clarification → 422 `{ refusal }`.

- [ ] **Step 1: Write the failing tests**: scope from `req.accountId`/`req.user.id` only; unknown `groupBy` rejected; `tier_required` → 403 `TIER_REQUIRED`; `no_data` → 422; success → Buffer + `image/png`; the DTO has no amount/rows field.
- [ ] **Step 2: Run** `npx jest src/modules/charts/charts.controller.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS; `cd apps/api && npx tsc --noEmit -p tsconfig.json` — no errors.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: share image endpoint"`

### Task 10: App chat card with Share (phone + desktop web)

**Files:**
- Create: `apps/mobile/src/components/chat/results/ChartResult.tsx`, `apps/mobile/src/services/charts.api.ts`
- Modify: `apps/mobile/src/components/chat/ActionResultCard.tsx` (case `'draw_chart'`), `apps/mobile/src/i18n/locales/*.ts` (all 11, `chat.chartResult.*`)
- Test: `apps/mobile/src/components/chat/results/__tests__/ChartResult.test.tsx`

**Interfaces:**
- Consumes: `AdhocSeries`, `AdhocChartSpec` (shared-types); `InteractiveDonutChart`, `InteractiveBarChart`, `InteractiveLineChart` (`data: ChartDataPoint[]`, `formatValue`); `shareFile(blob, fileName)` from `services/fileExport`; the blob-download pattern of `reports.api.ts:37`.
- Produces: `chartsApi.adhocImage(spec: AdhocChartSpec): Promise<Blob>`; `<ChartResult data={actionResult.data} desktop={desktop} />`.

- [ ] **Step 1: Write the failing tests**: title + `subjectLabel` rendered; `appliedForm` pie → donut with one point per row (`value = amount`); bar → bar chart; line → line chart; `fxApproximate`, `truncated`, `matchedCount` notes; `needsClarification` renders nothing; Share calls `chartsApi.adhocImage(data.attachment.spec)` then `shareFile(blob, 'chart.png')`; 403 `TIER_REQUIRED` opens `useUpgradeStore.getState().show()`; no client-side amount computation.
- [ ] **Step 2: Run** `cd apps/mobile && npx jest src/components/chat/results/__tests__/ChartResult.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.** Format with the formatter `CategoryBreakdownResult` uses. `desktop` → donut `size` 240, legend beside the chart. Keys via the `i18n-add-strings` skill: `chat.chartResult.share`, `.approx`, `.truncated` (`{{count}}`), `.matched` (`{{count}}`), `.shareFailed`.
- [ ] **Step 4: Run** the test and `npx jest src/i18n` — PASS. Then `npm run dev:web`: ask "pie chart of what I spent on <category>", "coffee by week as a line", "income by category this year"; check the card at < 1024 and ≥ 1024 px and that Share downloads a PNG.
- [ ] **Step 5: Commit** `git commit -m "adhoc charts: app chat card with share"`

### Task 11: Docs and close-out

**Files:**
- Create: `docs/wiki/features/adhoc-charts.md` (What / Entry points / Key concepts / Invariants = Global Constraints / Known gaps / History)
- Modify: `docs/wiki/features/bot-charts.md`, `chat-architecture.md`, `chat-spending-questions.md` (the filter moved to `SemanticFilterModule`), `docs/wiki/index.md`, `docs/wiki/log.md`
- Modify: `CLAUDE.md` — add `draw_chart` to the AI functions list (no numeral)
- Modify: `user_docs/<lang>/` chat section, all 11 locales; `npm run generate:help`

- [ ] **Step 1:** Write the wiki page; `python scripts/wiki-lint.py` — no errors.
- [ ] **Step 2:** Update user docs (extend the existing chat section) and regenerate help content.
- [ ] **Step 3:** Full gates: `npm run typecheck`, `npm run lint`, `cd apps/api && npx jest src/modules/charts src/modules/ai`, `cd apps/mobile && npx jest src/components/chat src/i18n` — all PASS.
- [ ] **Step 4:** `finish-aba-task` skill (ABA issue, log line); squash into one `ABA-{N} Draw ad-hoc charts from a chat question` commit. No push without the owner's OK.
