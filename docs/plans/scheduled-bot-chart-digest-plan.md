# Plan: scheduled bot chart digest (`scheduled-bot-chart-digest`)

Decisions (no live user, defaults picked): a separate message from the voice digest (not merged — different cadence, no LLM);
cap 5 schedules per user; one schedule per (user, chart type); WhatsApp sends only inside the 23h window (no image-header
template in v1 — skipped, retried next due slot); caption = the chart's own deterministic caption.

- [x] 1. Plan + contract (`docs/contracts/scheduled-bot-chart-digest.md`)
- [x] 2. Prisma model `ScheduledChartDigest` + migration (same commit)
- [x] 3. Pure schedule/parse utils (`chart-digest-schedule.util.ts`, `chart-digest-command.util.ts`) + specs
- [x] 4. `ChartDigestService` (create/list/remove, runOne) + `ChartDigestCron` (hourly) + module wiring
- [x] 5. REST: `GET/DELETE /users/me/chart-digests` (Settings)
- [x] 6. Telegram `/chartdigest` command (list | remove N | `<chart> <weekly|monthly>`)
- [ ] 7. Follow-ups: WhatsApp/Slack commands, mobile Settings UI, WhatsApp image-header template
- [x] 8. Wiki page + log, product idea `status: building`
