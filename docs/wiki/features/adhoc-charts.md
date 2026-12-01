# Ad-hoc charts from a chat question

## What this is
The `draw_chart` AI tool: a user asks, in the in-app chat (phone and desktop web) or in Telegram,
WhatsApp or Slack, for a chart the fixed catalogue of [bot-charts](bot-charts.md) cannot express
("pie chart of how much I spent on the renovation", "coffee by week as a line", "income by category
this year"). The model fills a narrow spec (measure, subject as typed, groupBy, form, period); the
server resolves the subject, computes every number with the app's spend rules and draws it. The app
shows a native card with a **Share** button (a PNG of the same resolved spec); the bots send the PNG
after their text reply. `show_chart` is unchanged and stays bot-only.

Built groupings: `category`, `subcategory`, `merchant`, `day`, `week`, `month`. Forms: pie (a real
donut), bar, line (time groupings only). Measures: expense and income. Periods: this_week,
this_month, last_month, last_3_months, this_year, all_time, custom.

## Entry points
- `apps/api/src/modules/charts/adhoc/adhoc-chart.service.ts` — `AdhocChartService.getSeries` (chat
  tool) and `getPng` (bots, share): gates, cache, rate limit, load, aggregate.
- `apps/api/src/modules/charts/adhoc/adhoc-spec.util.ts` — `normalizeSpec` (model args -> valid spec),
  `adhocWindow`.
- `apps/api/src/modules/charts/adhoc/chart-subject.resolver.ts` — `ChartSubjectResolver`.
- `apps/api/src/modules/charts/adhoc/adhoc-loader.service.ts` — loads units/refunds per subject kind.
- `apps/api/src/modules/charts/adhoc/adhoc-aggregation.util.ts` — `aggregateAdhoc`.
- `apps/api/src/modules/charts/templates/adhoc.ts` (+ `adhoc-donut`, `adhoc-bars`, `adhoc-line`,
  `adhoc-header`) — SVG builders.
- `apps/api/src/modules/charts/charts.controller.ts` — `POST /charts/adhoc/image`.
- `apps/api/src/modules/ai/services/ai-chart-tools.service.ts` — `executeDrawChart` and
  `drawChartNarration`; schema in `ai-tool-schemas.ts`.
- `apps/api/src/modules/ai/semantic-filter/` — `SemanticFilterModule` / `SemanticExpenseFilterService`
  (the semantic search extracted from `ChatService` so charts can use it without a module cycle).
- Bots: each `modules/{telegram,whatsapp,slack}/handlers/chat.handler.ts` renders the
  `adhoc_chart` attachment.
- App: `apps/mobile/src/components/chat/results/ChartResult.tsx` (+ `chartResultModel.ts`), a case in
  `ActionResultCard.tsx`, `apps/mobile/src/services/charts.api.ts` (`adhocImage`).
- Types: `AdhocChartSpec` / `AdhocSeries` in `packages/shared-types/src/dto/ai.ts`.

## Key concepts
### Subject resolution
The subject is the user's own words, never translated or corrected. Normalised name
(`normalizeName`: lowercase, emoji and symbols stripped), exact match first, then substring.
Precedence with `subjectKind: auto`: **project > category > tag > merchant**, then **semantic
category**, then **text**.
- One match on the highest non-empty level: draw it; lower levels that also matched come back as
  `alternatives`, which the model offers in one sentence.
- Several matches on one level: no chart, `needsClarification` + names; the model only asks.
- Merchant level: every substring match is one store under different spellings
  ("Biedronka 1234", "BIEDRONKA WARSZAWA") and is unioned, never ambiguous.
- No literal match on any level (auto only): **semantic category** — the topic word is often in
  another language than the category names ("ремонт" vs the Polish "Zakupy budowlane", a production
  bug where the chart showed ~5k of the ~39k the text answer gave). `SemanticNameMatcherService`
  (in `SemanticFilterModule`) asks the cheap model which of the account's categories of the measure
  (income categories for income) the subject means — a numbered list, integer indices back. Every
  matched category (plus its direct children) is **unioned** into one `category` subject named
  "A + B", never a clarification; a picked child whose parent is picked too is dropped (it is inside
  the parent's union). Categories only: projects, tags and merchants are proper names and stay
  literal. A model error (not cached), no match, or a union covering every category of an account
  with >= 3 categories falls through to text. Categories are read once per resolve. The mapping (category ids, `[]` for no match) is cached 10 minutes under
  `chart-subj:{accountId}:{measure}:{normalizeName(subject)}`; a hit rebuilds the subject from the
  current category list, dropping deleted ids. An explicit `subjectKind` (including `text`) skips it.
  A semantic-cache miss takes the request's one `chart-rl:{userId}` hit right before the model call
  (`resolve(..., { beforeModelCall })`), failing closed into `rate_limited` without calling the model.
- Still no match: **text** — the semantic search over descriptions and receipt line items
  (`buildSearchUnits` + the model returning integer indices, degrading to substring on error).
  It is immediate (no "shall I search?") and counts against the AI limit. Capped at 1 500 units; the
  plain loaders at 5 000 rows ("based on the latest N" in the caption). The loader reports which cap
  bound the read as `truncatedLimit` (the unit cap when it hit, else the row cap) and the caption, the
  PNG header and the app note print that number — never one guessed from the subject kind.
- Income: subjects are income categories, `IncomeTag`, `ProjectIncome` or text over descriptions; no
  merchant subject or grouping (`merchant` is coerced to `category`).

### Pipeline
`prepare` (tier pre-check, custom-period validation, encryption, resolve, tier on the resolved kind,
cache key) -> cache read -> rate-limit hit (only when it must compute) -> `compute` (load, aggregate, build `AdhocSeries`) ->
for a PNG: template -> resvg -> cache. The series is cached 10 minutes, the PNG separately under
`<key>:png`, so Share within 10 minutes draws exactly what the card showed.
Cache key: `chart:{accountId}:{currency}:{lang}:{tz}:adhoc:{sha1(canonical RESOLVED spec)}` — it keys
on resolved project/tag id, sorted category ids, sorted merchant keys or the normalised text, never
on the raw word; busted by `invalidateExpenseChatCache`.

### Grouping and form
Name groupings are pies (<= 6 slices + "Other", slices under 2% fold into Other); time groupings are
bars or lines over the slots of the full window, only elapsed slots drawn. An invalid pair is coerced
by `normalizeSpec` (name grouping -> pie/bar, time grouping -> bar/line); a pie that ends with one
row or a time grouping is drawn as a bar. `appliedGroupBy` / `appliedForm` report what was used.
A time grouping whose full window has more than 60 slots is coarsened in `adhocWindow` (day -> week
-> month, month being the coarsest) and the service builds the slots and the rows for that bucket, so
`this_year` by day is drawn by week and six years of `all_time` by week is drawn by month. The bar
template also clamps a bar's width to a small positive minimum as a backstop.

### What the model sees
Bots: no figure at all (the image caption carries them). App: the `total` and currency (plus
`noMerchantAmount` with an instruction to mention it when a merchant grouping left merchantless spend
out of the total), never per-row amounts. `endDate` is narrated clamped to today (never before
`startDate`), so `this_year` is not named as running to 31 December; the series keeps its own window.
A refusal becomes one fixed English reason sentence the model says in the user's language.
Failures: invalid tool args -> `invalid_request`; anything `getSeries` throws is caught in
`executeDrawChart`, logged as a warning and returned as `chart_failed`. Both carry `data.refusal`.
**`drawChartNarration` never forwards `errorMessage`**: a known code gets its fixed sentence, anything
else one generic sentence. The app card maps `chart_failed`/`invalid_request` (and any unrecognised
code) to a localized `chat.chartResult.refusal.*` line; a failed `draw_chart` never renders the generic
`chat.resultFailed` card with raw error text. The app card also shows "Spending without a store"
(`chat.chartResult.noMerchant`) when `noMerchantAmount > 0`.

### Tier, encryption, limits
- Free: an expense chart of the whole account or one category, by `category`/`subcategory`, for
  `this_week`/`this_month`. Everything else (project, tag, merchant, text, income, other periods,
  time groupings, merchant grouping) is Pro, refused as `tier_required` (the share endpoint turns
  it into the standard `TIER_REQUIRED` 403 so the app opens `UpgradeGate`).
- Encryption: tier >= 2 -> `encrypted_full`; tier 1 -> `encrypted_names` for anything except a
  subject-less time grouping (a category subject is refused too, so the app copy offers only charts
  of all spending over time by day, week or month).
- Rate limit: shared `chart-rl:{userId}` window with the bot charts, 10 per 10 minutes, fail closed.

## Invariants
- **Numbers never come from the model.** It passes enums and the subject as typed, never ids,
  amounts, colours or slice counts; it never states a figure absent from the result.
- **An empty result that needed a computation counts one rate-limit hit** (the load, and for a text
  subject a model call, was paid for); **a clarification, or any refusal decided before the cache,
  counts none.** Cache hits are free, **and so is rendering a PNG from a cached series** (rendering
  is cheap): the bot path calls `getSeries` (one hit) and then `getPng`, which must neither pay a
  second hit nor refuse after the reply promised an image. A fully uncached `getPng` is exactly one
  hit; a cached PNG is none.
- **The semantic-category model call is metered when it happens, and a request pays at most one
  hit.** It runs during resolution, before the series cache and before the tier check on the resolved
  kind, and `POST /charts/adhoc/image` has no other throttle — so a semantic-cache miss takes the
  `chart-rl:{userId}` hit right before the model call (fail closed: Redis error or over the limit ->
  `rate_limited`, the model is not called), and the request's computation then takes no second hit.
  A semantic-cache hit costs nothing extra; its computation pays as usual. Only that model call
  breaks "refusals before the cache count none": a request refused afterwards (e.g. `tier_required`)
  still paid for the call it made.
- **The tier is checked on the asking user before the cache**, and again after the subject resolves
  (the resolved kind decides free vs Pro), so a cached Pro series is never served to a free member.
- **The one-slice regroup** (expense category/subcategory -> merchant) happens only when the
  merchant pie has >= 2 slices AND the same total; otherwise the single slice stays. A one-slice
  income pie regroups to month.
- **Refund netting by subject:** a category subject nets refunds in its categories WITHOUT requiring
  the original expense to be among the loaded rows; project and tag subjects require the original to be
  loaded. A merchant subject is gross (as in top merchants); a text subject nets no refunds.
- **Merchant subjects union every spelling** — never "ambiguous".
- **The semantic category step runs only for `subjectKind: auto` after every literal level found
  nothing, and only over categories.** Several matched categories are one unioned subject, never a
  clarification; a model error, an empty answer or a union covering every category (>= 3) is no
  match, never "everything". Its mapping is cached (ids, not the series), so a repeated chart does not call the
  model; a cached id that no longer exists is dropped, and none left means text.
- **The pie always keeps its top slice**, even under the 2% fold, so there is never a lone "Other".
- **Pie total is the full net sum clamped at 0**; a total <= 0 or no rows is `no_data`, never a zero
  chart.
- **`AdhocChartService` does NO membership check.** The chat tool and the bot handlers pass the
  guard-derived account and user ids; the service only scopes every query to `accountId`.
- **The share endpoint scopes from `req.accountId` / `req.user.id`** (set by `JwtAuthGuard` +
  `AccountContextGuard`), never from the body, and re-resolves the spec server-side through the same
  tier, encryption and rate-limit path — client-sent rows are never trusted. It is read-only, so it
  has no `ViewerBlockGuard`.
- **App spend rules apply** as in bot-charts: split attribution, planned and split-receivable
  excluded, `isDebt` never a filter, FX via `common/utils/fx.ts` with `fxApproximate` flagged.
- **No raw error text reaches a user.** `executeDrawChart` catches and returns a fixed code,
  `drawChartNarration` never forwards `errorMessage`, and the app card falls back to `chart_failed`.
- **`draw_chart` is a READ tool**: no confirmation card; in bots the narration carries no figure.
- Never import a runtime value from `@budget/shared-types` into the API (deploy guard).

## Known gaps
- `item`, `weekday` and `member` groupings (and the `tag` / `project` groupBy) are designed but not
  built; `normalizeSpec` rejects any other `groupBy`.
- Alternative buttons in the bots are not built: bots only get the model's one-sentence offer.
- Comparisons (two subjects or two periods in one chart) are out of scope — a separate task.
- The chart card is not persisted in chat history; after a reload only the text remains.
- A free user may be asked to clarify between two projects and then be refused (the free tier has
  no project subject).
- Non-English chart labels were not reviewed by native speakers.
- The share call is a raw `fetch` (an image body), so it gets no 401 refresh; an expired token fails
  the Share once.

## History
Design: `docs/superpowers/specs/2026-12-01-adhoc-chat-charts-design.md`; issue [ABA-882](https://github.com/micode-ai/ai-budget-assistant/issues/922). Topic words mapped to categories semantically: [ABA-883](https://github.com/micode-ai/ai-budget-assistant/issues/923).
Related: [bot-charts](bot-charts.md), [chat-architecture](chat-architecture.md),
[chat-spending-questions](chat-spending-questions.md),
[display-currency-conversion](display-currency-conversion.md).
