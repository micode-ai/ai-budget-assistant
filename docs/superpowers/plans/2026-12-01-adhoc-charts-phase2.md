# Ad-hoc charts — Phase 2 Implementation Plan

> Superseded during implementation: callback prefix `cha` (not `ca`), 16-hex ids, item lines scaled to what was paid — see the wiki page.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three new groupings for `draw_chart` — by receipt item ("what was it spent on"), by weekday, by member — plus buttons in the bots that redraw the chart under the other interpretation of an ambiguous subject.

**Architecture:** Extends the phase-1 pipeline (`apps/api/src/modules/charts/adhoc/`): the spec enums grow, the loader carries receipt lines and payers when a grouping needs them, `aggregateAdhoc` gets three branches, the templates reuse donut / ranked bars / vertical bars, and the bot delivery gains a stored-spec callback for alternatives. Wiki: `docs/wiki/features/adhoc-charts.md`.

**Tech Stack:** NestJS 10, Prisma 5, resvg templates, Telegraf / WhatsApp Cloud API / Slack, Expo RN, Jest.

**Spec:** `docs/superpowers/specs/2026-12-01-adhoc-chat-charts-design.md` (phase 2 line + "Grouping × form").

## Global Constraints

- Phase-1 constraints still bind (numbers never from the model; tier before cache; encryption; one `chart-rl` hit per request; spend rules; `chart:` cache prefix; 11 locales; no runtime `@budget/shared-*` import in apps/api).
- New groupBy values: `item`, `weekday`, `member`. Form matrix: `item` → pie or bar (ranked); `member` → pie or bar; `weekday` → bar only (vertical, Mon→Sun, localized short names). Invalid pairs coerce to the default (pie for item/member, bar for weekday).
- `item`: a receipt line is one unit labelled by `canonicalName` (else `description`), grouped on `trim().toLowerCase()` of that label, label = most frequent spelling; an expense without lines is one unit labelled by its `description` (else merchant, else "Unnamed"). Top 6 + Other, < 2 % folds into Other. Income + `item` → coerced to `category`.
- `item` with a category subject: an itemised expense contributes its lines scaled by `inSubjectShare / expenseAmount` (so a split receipt never counts more than its in-subject share); refunds are NOT netted per item (a refund cannot be traced to a line) — the series says so via `refundsNotNetted: true` and the card/caption note it.
- `weekday`: net spend per weekday over ELAPSED days of the window (future days never read); a weekday with no spend on elapsed days is a real 0; a weekday with no elapsed day yet is flagged `future: true` (outline, never a 0 bar). Seven rows, Monday first, always all seven. `AdhocSlice` gains optional `future?: boolean`.
- `member`: payer = `paidByUserId ?? userId` (expenses), `userId` (incomes); refunds net against the original payer; only for account types shared / business / trip with ≥ 2 members, else refusal `not_shared` BEFORE any expense read; departed members and unknown payers share one "Former member" row; blank names get the neutral fallback — reuse the exact rules of `ChartDataService.memberSplit`.
- Tier: all three new groupings are Pro. Encryption tier 1: `item` → `encrypted_names` (line and description text is ciphertext); `weekday` and `member` without a subject are allowed (member names are not encrypted).
- Bot alternatives: when a series has `alternatives`, the bots attach one button per alternative ("Show as category «X»"). The callback carries a short id; the spec it redraws lives in Redis under `chart-alt:{id}` for 24 h with `{ userId, accountId, spec }` (spec with `subjectKind` forced to the alternative's kind). Callback data: Telegram `ca:<id>` (≤ 64 bytes), WhatsApp `ca--<id>`, Slack `ca_<id>`. A tap by a different user than the stored `userId`, or an expired id, answers with a localized "this button has expired" text and draws nothing. Delivery goes through `ChartDeliveryService.deliverAdhoc` (same gates, same metering).
- The app ignores `alternatives` in this phase (no buttons there).

## Review Focus

1. A split receipt (800 total, 300 in the subject category) grouped by `item` contributes 300 across its lines, never 800 (Task 3 test).
2. `weekday` on `this_month` early in the month: future days are absent, past days with no spend count as 0, all seven rows present (Task 3 test).
3. `member` on a personal account is refused `not_shared` without reading expenses (Task 4 test).
4. An alternatives button tapped by another member of the same group chat redraws nothing and reveals nothing (Task 6 test).
5. A Telegram callback id stays ≤ 64 bytes (Task 6 test).

---

### Task 1: Spec enums, matrix, tool schema

**Files:**
- Modify: `apps/api/src/modules/charts/adhoc/adhoc-chart.types.ts`, `adhoc-spec.util.ts`, `packages/shared-types/src/dto/ai.ts` (mirror), `apps/api/src/modules/ai/services/ai-tool-schemas.ts` (draw_chart enums + description lines: "what was it spent on / на что потрачено" → `item`; "by weekday / по дням недели" → `weekday`; "who spent how much / кто сколько" → `member`)
- Test: `adhoc-spec.util.spec.ts`, `ai-chart-tools.service.spec.ts` (enum snapshot)

**Interfaces:**
- Produces: `AdhocGroupBy` adds `'item' | 'weekday' | 'member'`; `AdhocSeries` adds `refundsNotNetted: boolean`.

- [ ] **Step 1: Failing tests** — `normalizeSpec`: `item`+`line` → `pie`; `weekday`+`pie` → `bar`; `member` default form `pie`; income+`item` → `category`; `isFreeSpec` false for each new grouping; schema enum snapshot includes the three values.
- [ ] **Step 2: Run** `cd apps/api && npx jest src/modules/charts/adhoc/adhoc-spec.util.spec.ts src/modules/ai/services/ai-chart-tools.service.spec.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS; `npx tsc --noEmit -p tsconfig.json` clean.
- [ ] **Step 5: Commit** `adhoc charts phase 2: groupings in spec and tool schema`

### Task 2: Loader carries lines and payers

**Files:**
- Modify: `apps/api/src/modules/charts/adhoc/adhoc-loader.service.ts`, `adhoc-chart.types.ts` (`AdhocUnit` gains `lines?: { label: string; amount: number }[]` already converted, and `payerId?: string | null`)
- Test: `adhoc-loader.service.spec.ts`

**Interfaces:**
- Consumes: the `AdhocLoadInput` gains `groupBy: AdhocGroupBy`.
- Produces: when `groupBy === 'item'`, every expense unit (all subject kinds, incl. text where a unit is already a line) carries `lines`; when `groupBy === 'member'`, every unit and refund-original carries `payerId`. Other groupings load exactly what they load today.

- [ ] **Step 1: Failing tests** — `item` + category subject: an itemised 800 expense with 300 in-subject share → lines scaled by 300/800 summing to 300; an expense without lines → one line labelled by description; `member`: `payerId = paidByUserId ?? userId`, income `userId`; groupings other than item/member do NOT select `items`/payer columns (assert the Prisma `select`).
- [ ] **Step 2: Run** `npx jest src/modules/charts/adhoc/adhoc-loader.service.spec.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `adhoc charts phase 2: loader carries lines and payers`

### Task 3: Aggregation branches

**Files:**
- Modify: `apps/api/src/modules/charts/adhoc/adhoc-aggregation.util.ts`
- Test: `adhoc-aggregation.util.spec.ts`

**Interfaces:**
- Consumes: Task 2 units; `AdhocAggregateInput` gains `weekdayLabels: string[]` (Mon-first, localized), `memberName: (id: string | null) => string`, `today: string` (exists).
- Produces: `aggregateAdhoc` handles `item` (ranked, top 6 + Other, `refundsNotNetted: true`), `weekday` (7 rows Mon→Sun, elapsed days only, net, clamped bar ≥ 0 in the template only), `member` (reuse `totalsByMember`; Former-member bucket).

- [ ] **Step 1: Failing tests** — item grouping merges "Farba biała"/"farba biała " into one row labelled by the most frequent spelling; 9 items → 6 + Other; split receipt contributes 300; weekday on 2026-12-03 for `this_month` (anchor 1): Mon/Tue/Wed sum their elapsed days; Thu–Sun have no elapsed occurrence yet → amount 0 with `future: true` (the template draws an outline, never a 0 bar); a weekday with elapsed days but no spend → 0 with `future: false`; member: refund nets against original payer; departed payer → Former member row.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** `npx jest src/modules/charts` — PASS.
- [ ] **Step 5: Commit** `adhoc charts phase 2: item, weekday and member aggregation`

### Task 4: Service gates and series

**Files:**
- Modify: `apps/api/src/modules/charts/adhoc/adhoc-chart.service.ts`
- Test: `adhoc-chart.service.spec.ts`

- [ ] **Step 1: Failing tests** — `member` on a personal account (or < 2 members) → `not_shared` before the loader and before the limiter; tier 1 + `item` → `encrypted_names`; tier 1 + no subject + `weekday` → allowed; free + any new grouping → `tier_required` before cache; `refundsNotNetted` carried to the series; member names come from the account's members (same query shape as `memberSplit`).
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** `npx jest src/modules/charts` — PASS.
- [ ] **Step 5: Commit** `adhoc charts phase 2: gates for the new groupings`

### Task 5: Templates, labels, narration, app card

**Files:**
- Modify: `apps/api/src/modules/charts/templates/adhoc.ts` (+ bars for weekday with future outline), `chart-labels.ts` (`adhocBy_item`, `adhocBy_weekday`, `adhocBy_member`, `adhocRefundsNotNetted`, all locales), `adhoc-header.ts` (note line), `apps/api/src/modules/ai/services/ai-chart-tools.service.ts` (`drawChartNarration` passes `refundsNotNetted`)
- Modify: `apps/mobile/src/components/chat/results/chartResultModel.ts`, `ChartResult.tsx` (weekday → bar; `refundsNotNetted` note; key `chat.chartResult.refundsNotNetted`, 11 locales)
- Test: template specs, `chart-labels` parity, mobile `ChartResult.test.tsx`

- [ ] **Step 1: Failing tests** — weekday renders 7 bars with localized short names and an outline for `future` rows; item donut legend lists item names; note line present when `refundsNotNetted`; mobile model maps weekday → bar and emits the note.
- [ ] **Step 2–4:** run `npx jest src/modules/charts/templates src/modules/charts/chart-labels src/modules/ai/services/ai-chart-tools.service.spec.ts` and `cd apps/mobile && npx jest src/components/chat src/i18n` — FAIL then PASS; render one PNG per new grouping (controller checks visually).
- [ ] **Step 5: Commit** `adhoc charts phase 2: templates, labels and card`

### Task 6: Alternative buttons in the bots

**Files:**
- Create: `apps/api/src/modules/charts/adhoc/adhoc-alternatives.service.ts` (+ spec) — `store(userId, accountId, spec, alt): Promise<string>` (8-char id, `chart-alt:{id}`, 24 h), `load(id, userId): Promise<{accountId, spec} | null>` (null when expired or another user)
- Modify: `chart-delivery.service.ts` (`deliverAdhoc` passes alternative buttons `{ id, label }` to `sendChart`), the three senders (render `ca:`/`ca--`/`ca_` buttons), the three bots' callback routing (Telegram `telegram-bot.service.ts`, WhatsApp `handlers/stats.handler.ts` pattern, Slack interactivity) → `load` → `deliverAdhoc`; shared bot i18n `adhocAltButton` ("Show as {{kind}} «{{name}}»") and `adhocAltExpired` in `common/bot-i18n/shared-messages.ts` (all bot languages)
- Test: alternatives service spec, delivery spec, one routing spec per bot

- [ ] **Step 1: Failing tests** — store/load round trip; load by another user → null; expired → null; Telegram callback `ca:<id>` ≤ 64 bytes; a tap redraws with `subjectKind` forced to the alternative; another user's tap → expired text, no `getPng` call; buttons appear only when `alternatives` is non-empty, and never on WhatsApp outside the 24 h window rules already applied by its sender.
- [ ] **Step 2–4:** `npx jest src/modules/charts src/modules/telegram src/modules/whatsapp src/modules/slack src/modules/public-api/docs` — FAIL then PASS.
- [ ] **Step 5: Commit** `adhoc charts phase 2: alternative buttons in bots`

### Task 7: Docs

- [ ] Wiki `docs/wiki/features/adhoc-charts.md`: groupings, the item-scaling and refund rule, weekday future rows, member rules, alternatives storage and callback formats; remove them from Known gaps.
- [ ] Spec: mark phase 2 done with the decisions above.
- [ ] `user_docs/<11 langs>/07-ai-chat.md` "Charts from a question": add the three groupings with one example each and the bot "other interpretation" button; `npm run generate:help`.
- [ ] Gates: `npm run typecheck`; API jest charts/ai/bots; mobile jest chat/i18n; `python scripts/wiki-lint.py`.
- [ ] Commit `adhoc charts phase 2: docs` (issue, log line and squash by the controller).
