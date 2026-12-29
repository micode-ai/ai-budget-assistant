# Scheduled chart digest

## What this is
A user asks a bot to send a chosen chart on a schedule (weekly Monday 08:00 or monthly on the 1st, local time). The image and its deterministic caption come from the existing bot-charts pipeline; no LLM is involved. Separate from the voice digest on purpose (different cadence, no narration).

## Entry points
- `apps/api/src/modules/chart-digest/chart-digest.service.ts` — create/list/remove, `runOne`.
- `apps/api/src/modules/chart-digest/chart-digest.cron.ts` — hourly sweep.
- `apps/api/src/modules/chart-digest/chart-digest-schedule.util.ts`, `chart-digest-command.util.ts` — pure due-check and command parsing.
- `apps/api/src/modules/chart-digest/chart-digest.controller.ts` — `GET/DELETE /users/me/chart-digests`.
- `apps/api/src/modules/telegram/handlers/chart-digest.handler.ts` — `/chartdigest`.
- Contract: kept locally in the (gitignored) contracts folder.

## Key concepts
The row stores the ChartSender `target` captured from the bot context, so sending needs no link lookup. Delivery goes through `ChartsService.getChart` + `ChartSenderRegistry`, so tier and encryption refusals apply at send time and arrive as text.

## Invariants
- One schedule per (user, chart type); at most 5 per user.
- The cron pages by id over a predicate it never mutates (same hazard as the voice digest) and locks per local week/month in Redis; a Redis outage skips the run.
- `lastSentAt` is stamped only on a successful chart send. A failed one releases the lock and is retried for up to 3 hours after the slot.
- Before each send the user must still be a member of a live account: the row outlives the membership.
- A weekly schedule covers `last_week`, also for rows stored with `this_week`: it fires on Monday morning.
- WhatsApp is never sent outside the 23h customer-service window.
- Removal is scoped by `userId`.

## Known gaps
WhatsApp and Slack commands, an app Settings screen, the WhatsApp image-header template, and user docs are not built yet. A skipped WhatsApp send is not retried until the next due slot.

## History
[ABA-879](https://github.com/micode-ai/ai-budget-assistant/issues/919) — first cut, Telegram only.
