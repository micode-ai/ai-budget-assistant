# Contract: scheduled bot chart digest

## Data
`ScheduledChartDigest` (`scheduled_chart_digests`): `id`, `userId`, `accountId`, `channel` ('telegram'|'whatsapp'|'slack'),
`target` (the ChartSender target captured from the bot context: Telegram chat id, WhatsApp phone, Slack `team:channel`),
`chartType` (ChartType), `period` ('this_week'|'this_month'|'last_month'|'last_3_months'), `cadence` ('weekly'|'monthly'),
`day` (weekly: 0=Sun..6=Sat; monthly: 1..28), `hour` (0..23, user's timezone), `lastSentAt`, `createdAt`.
`@@unique([userId, chartType])`; max 5 per user (`MAX_CHART_DIGESTS`).

## Service `ChartDigestService`
- `create(userId, accountId, {channel,target,chartType,period?,cadence,day?,hour?})` → upsert on (userId, chartType); throws `ChartDigestLimitError` past the cap.
- `list(userId)`, `remove(userId, id)` (scoped by userId).
- `runOne(row, now)` → `'sent'|'refused'|'window_closed'|'failed'`; stamps `lastSentAt` only on `'sent'`.

## Cron
Hourly `10 * * * *`; pages by id over all rows (no predicate the sweep mutates); `isChartDigestDue` in the user's timezone with a resend guard
(weekly 6d, monthly 25d); Redis lock `cd:{id}:{periodKey}` via `setIfAbsent` (Redis outage → skip).

## REST (JwtAuthGuard only, user-level)
`GET /users/me/chart-digests` → `ChartDigestSummary[]`; `DELETE /users/me/chart-digests/:id`.

## Bot command
`/chartdigest` (Telegram) — no args: list; `remove <n>`; `<merchants|categories|spending> <weekly|monthly>` creates.

## Invariants
- Numbers never from a model: the caption comes from `ChartsService.getChart`.
- Tier gating is enforced by `getChart` at send time (a downgraded user gets the refusal text, not a chart).
- WhatsApp outside the 23h window is never sent (no template in v1).
- A permanent send failure never throws out of the cron; one bad row never stops the sweep.
