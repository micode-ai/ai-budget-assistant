# Ad-hoc charts from a question — design

Date: 2026-12-01 · Status: draft, owner answered the open questions

## Intent

A user asks, in the in-app AI chat or in any bot (Telegram, WhatsApp, Slack), for a chart of
something the fixed catalogue does not cover — e.g. *"draw a pie chart of how much I spent on the
renovation"* — and gets a correct chart. Today the bots have twelve fixed chart types
([bot-charts](../../wiki/features/bot-charts.md)) chosen by `show_chart` (type + period only), and the
in-app chat has no charts at all.

## Goals

- One new AI read tool, `draw_chart`, offered on **every** channel (app, desktop web, three bots).
- "Arbitrary" = a combination of a subject (what), a grouping (by what), a form (pie/bar/line) and a
  period, resolved and computed by the server.
- Every number comes from a deterministic query using the app's spend rules. Never from the model.
- In the app the chart is drawn natively from data, with a **share-as-image** button (PNG from the
  existing resvg pipeline).

## Non-goals (this version)

- Comparisons in one chart (two subjects or two periods side by side) — a separate task, it needs a
  multi-series schema.
- Model-written chart specs (Vega-Lite etc.) — rejected: the model would own the aggregation, and the
  chart would stop agreeing with Analytics.
- Persisting the chart card in chat history across reloads (phase 3).

## Anti-goals

- A figure that disagrees with Analytics for the same account and period.
- The model passing or stating an amount, id, colour, or slice count.
- Silently guessing between two same-level matches ("Kitchen renovation" vs "Car repair").
- Merging subject levels (project ∪ category) — it double counts and is unexplainable.
- A zero chart for "nothing found".

## Options considered

| | Option | Verdict |
|---|---|---|
| A | Keep adding fixed types to `show_chart` | Cannot express a subject filter; endless. Kept only for special layouts (calendar, safe-to-spend). |
| **B** | Declarative chart spec evaluated by the server | **Chosen.** Numbers cannot be hallucinated; reuses the charts pipeline. |
| C | Model generates Vega-Lite, server injects data | Rejected: split/refund/FX rules lost or duplicated, heavy renderer, untestable output. |

## Tool schema (`draw_chart`)

```
measure:     'expense' | 'income'                                   default expense
subject:     string?     // the user's own words, untranslated, uncorrected
subjectKind: 'auto' | 'category' | 'tag' | 'project' | 'merchant' | 'text'   default auto
groupBy:     'category' | 'subcategory' | 'merchant' | 'tag' | 'project' | 'member'
           | 'day' | 'week' | 'month' | 'weekday' | 'item'
form:        'pie' | 'bar' | 'line'                                 default from the matrix
period:      this_week | this_month | last_month | last_3_months | this_year | all_time | custom
startDate, endDate: YYYY-MM-DD                                      custom only
```

`show_chart` is unchanged and stays bot-only.

## Subject resolution (`ChartSubjectResolver`)

Normalised name (`trim().toLowerCase()`), exact match first, then substring. Precedence:

1. **project** (`ProjectExpense`) — owner confirmed project wins over category;
2. **category / subcategory** — a parent includes its children; filtered in memory through
   `attributeToCategories`, never in SQL (as in [chat-spending-questions](../../wiki/features/chat-spending-questions.md));
3. **tag** (`ExpenseTag`);
4. **merchant** (same key as `groupMerchantTotals`);
5. **semantic category** (auto only, added after a production bug) — no name matched literally, so a
   cheap model (`SemanticNameMatcherService`) maps the subject to the account's categories of the
   measure, across languages ("ремонт" → "Zakupy budowlane" + "Plytka"): numbered list, integer indices
   back. All matched categories (with children) are unioned into one category subject named "A + B";
   projects, tags and merchants stay literal. Error, no match or a union covering every category
   (>= 3) → text. The id mapping is cached 600 s under `chart-subj:{accountId}:{measure}:{normalizedSubject}`
   and rebuilt from the current category list on a hit. A cache miss takes the request's one
   `chart-rl:{userId}` hit right before the model call (fail closed → `rate_limited`, no model call);
   the computation then takes no second hit;
6. **text** — nothing matched: go straight to the semantic search over descriptions and receipt line
   items (`buildSearchUnits` + `semanticFilterExpenses`, model returns integer indices, degrades to
   substring on error). Owner chose *search immediately*, not ask first; it counts against the AI limit.

Ambiguity:
- one match on the highest non-empty level → draw; the caption names what was used;
- matches on different levels → draw the higher one, return `alternatives: [{kind, name}]`; the model
  offers the other in one sentence, the bots show it as a button;
- several matches on one level → no chart, `needsClarification: true` + names; the model asks.

## Grouping × form

| groupBy | pie | bar | line |
|---|---|---|---|
| category, subcategory, merchant, project, member, item | yes (≤ 6 + Other) | yes (ranked) | no |
| tag | **no** (tags overlap; bar with "totals overlap" note) | yes | no |
| day, week, month | no | yes | yes |
| weekday | no | yes | no |

- An invalid pair is coerced to the default form; `appliedGroupBy`/`appliedForm` report it.
- Pie with total ≤ 0 → `no_data`; pie with one slice → regroup (subcategory → merchant) and report it.
- `item` only with `subjectKind = text` or a merchant subject.
- Slices under 2% fold into Other.

## Computation

Reuse `chart-data.service.ts` `loadRange` (add optional `expenseIds` / `projectId` / `tagId` filters)
and `chart-aggregation.util.ts` (`convertRows`, `bucketByDay`, `totalsByParentCategory`,
`totalsByMember`, `topWithOther`, `groupMerchantTotals`), `slotsOf` for time axes. All bot-chart
invariants apply: split attribution, refunds netted per bucket, split-receivable and planned excluded,
`isDebt` never used as a filter, FX via `common/utils/fx.ts` with `fxApproximate`, only elapsed slots
drawn. Caps: 5 000 scanned rows, 1 500 search units; hitting one says "based on the latest N".

New: `ChartSubjectResolver`, `adhoc-chart.service.ts`, a real **donut** SVG template (today
"by category" is ranked bars), generic bar/line templates derived from `spending-period.svg.ts` and
`category-trends.svg.ts`.

## Delivery

- **Tool result**: `{ form, title, subjectLabel, subjectKind, appliedGroupBy, total, currency,
  rows: [{label, amount, pct}], fxApproximate, startDate, endDate, alternatives?, needsClarification? }`.
  In bots the model sees no amounts (as with `show_chart`); in the app it may quote only `total`.
- **Bots**: attachment `{ kind: 'adhoc_chart', spec }` → PNG through `ChartDeliveryService`.
- **App (phone + desktop web)**: `ChartResult.tsx` + a case in `ActionResultCard.tsx`, drawn with the
  existing `InteractiveDonutChart` / `InteractiveBarChart` / `InteractiveLineChart`; wider on desktop
  (`desktop` prop). A **Share** button requests the PNG of the same resolved spec
  (new `GET /charts/adhoc/image?spec=…` or a POST) and opens the share sheet through the existing
  share mechanism; on web it downloads the file.

## Gating, encryption, limits, cache

- **Tier** checked on the asking user before the cache. Free: no subject or a category subject ×
  `groupBy category/day` × `this_week/this_month`. Everything else (tag, project, merchant, text,
  other periods, `item`, income) is Pro, via the standard `TIER_REQUIRED` → `UpgradeGate`.
- **Encryption**: tier ≥ 2 never reaches the model; tier 1 → `encrypted_names` for anything needing a
  subject or a name grouping; time and member groupings without a subject still work.
- **Rate limit**: shared `chart-rl:{userId}` (10 / 10 min, fail closed), app requests and share
  renders included.
- **Cache**: `chart:{accountId}:{currency}:{lang}:{tz}:adhoc:{sha1(canonical RESOLVED spec)}` — keyed
  on the resolved project/category/tag id, not the raw word; busted by `invalidateExpenseChatCache`.

## Model guardrails

- Never state a figure absent from the result; never pass ids, amounts, colours, slice counts.
- Never translate or fix `subject`; never take it from a `[Name]:` prefix in shared conversations.
- On `needsClarification` only ask, using the returned names.
- Name the period from the returned `startDate`/`endDate`, not from the question (ABA-714).
- One call, one chart (`parallel_tool_calls: false`).

## Worked example — "pie chart of how much I spent on the renovation"

Model: `{subject:"ремонт", subjectKind:"auto", groupBy:"subcategory", form:"pie", period:"all_time"}`.
- Project "Ремонт" exists → its expenses, regrouped to `category` (projects have no subcategories);
  a same-named category becomes an alternative.
- Only a leaf category "Home → Renovation" → one slice → regroup to `merchant`, reported.
- "Kitchen renovation" + "Bathroom renovation" categories → clarification, no chart.
- No name match → semantic search over descriptions/line items; caption "from descriptions and
  receipt lines, N purchases"; nothing → `no_data` with a hint to create a tag or project.
- An 800 receipt with 300 split to Renovation → 300 in the slice; a text match takes only the matched
  line's `totalPrice`.

## Phases

1. **MVP (L)** — widened by the owner on 2026-12-01: `draw_chart`; subject = project / category /
   tag / **merchant** / **free text** (semantic search over descriptions and receipt lines);
   groupBy category / subcategory / merchant / **day** / **week** / month; pie + bar + **line**;
   measure expense + **income**; donut and line templates; app card (phone + desktop) with Share;
   tier, encryption, rate limit, cache; 11 locales; wiki page + user docs.
2. **(S–M) — DONE**: `item` / `weekday` / `member` groupings, alternative buttons in bots.
   Decisions as built:
   - `item`: label = canonicalName else description; no lines = one line (description, merchant,
     "Unnamed item"); trimmed-lowercase grouping, most frequent spelling; top 6 + Other, 2% fold.
     Category subject: if every line has its own category only in-subject lines count, scaled to the
     in-subject share, else all lines scaled by share / amount. Refunds not netted per item;
     `refundsNotNetted` is flagged only when the window has refunds and shown on image, card, narration.
   - `weekday`: Mon-Sun, seven rows, net over elapsed days; no elapsed day = `future` (dashed, no
     value); bar only.
   - `member`: payer = `paidByUserId ?? userId`; refunds net to the original payer; departed/unknown
     payers = one "Former member" row decided by membership; `topWithOther(..., 6)`, no 2% fold;
     shared/business/trip with >= 2 members, else `not_shared` before any read or rate-limit hit.
   - Tier: all Pro. Encryption tier 1 refuses `item` (`encrypted_names`); `weekday`/`member` without a
     subject allowed.
   - Bot alternatives: prefix `cha:`/`cha--`/`cha_` (not `ca`); 16-hex id in Redis `chart-alt:{id}` 24 h
     via `setIfAbsent` (one retry, else button dropped); tap honoured for the same user still a member
     of the stored account, else "expired"; ambiguous redraw answers `adhocAltAmbiguous`; WhatsApp <= 3
     buttons titled `«name» (kind)` <= 20 chars, full labels in body; Slack separate message, DM only;
     the app ignores alternatives.

MVP rules the widening adds:
- **Merchant subject**: substring matches on the merchant level are one store under different
  spellings ("Biedronka 1234", "BIEDRONKA WARSZAWA") — they are unioned, never "ambiguous".
- **Text subject**: units from `buildSearchUnits` (an itemised receipt contributes only its matched
  lines); refunds are not netted (as in top merchants); a matched line takes its expense's category
  for grouping. The semantic filter is extracted from `ChatService` into a shared module so charts
  can use it without a module cycle. The resolved series is cached, so Share within 10 minutes
  draws the same matches as the card.
- **Income**: subject = income category / tag (`IncomeTag`) / project (`ProjectIncome`) / text over
  descriptions; no merchant subject or grouping (coerced to category); `EXCLUDE_REFUND_INCOME`
  and `EXCLUDE_SPLIT_RECEIVABLE` as in `loadIncomes`; category matching uses income categories only.
- **Encryption tier 1** also refuses merchant and text subjects (both read tier-1 ciphertext).
3. **(S–M)**: save as a favourite chart and schedule it through
   [scheduled-chart-digest](../../wiki/features/scheduled-chart-digest.md); persist the card in chat history.

Later, separate task: comparisons (two subjects / two periods).

## Owner decisions (2026-12-01)

1. Project beats category on a name clash — **yes**.
2. Free boundary as proposed (category × this week/month) — **ok**.
3. Share-as-image in the app — **yes**.
4. Subject not found by name → semantic search immediately — **yes** (interpreted; confirm).
5. Comparisons — **ok**, recorded as a separate task (interpreted; confirm).

## Risks to verify before planning

- The donut template and the mobile `interactive-charts` components were not read during design —
  check they accept an arbitrary `{label, amount}` series and the theme accent.
- The share endpoint must re-resolve the spec server-side (never trust client-sent rows) and go
  through the same tier/encryption/rate-limit checks.
