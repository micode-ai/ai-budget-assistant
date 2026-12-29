# Telegram Bot

*Related: [whatsapp-bot](whatsapp-bot.md), [slack-bot](slack-bot.md),
[bot-receipt-editing](features/bot-receipt-editing.md),
[bot-categorize-command](features/bot-categorize-command.md), [voice-digest](features/voice-digest.md)*

## What this is
A Telegraf-based Telegram bot embedded in the NestJS API (`modules/telegram/`) that lets users interact with their budget via text, voice, photos and documents — all authenticated against their app account. The user-facing assistant bot; operational alerts go to a separate ops bot (see Key concepts).

## Entry points
- `apps/api/src/modules/telegram/telegram.module.ts` — registers the bot and all handlers
- `apps/api/src/modules/telegram/telegram-bot.service.ts` — `TelegramBotService`: launch mode, command and update routing (`bot.command`, `bot.on('callback_query' | 'voice' | 'audio' | 'photo' | 'document' | 'text')`), `verifyWebhookSecret`
- `apps/api/src/modules/telegram/telegram-bot.controller.ts` — `POST /telegram/webhook` (excluded from the `/api/v1` prefix in `apps/api/src/global-prefix-exclusions.ts`)
- `apps/api/src/modules/telegram/handlers/` — one file per handler; `ls` the directory for the current set
- `apps/api/src/modules/telegram/telegram-link.service.ts` + `UsersController` (`POST /users/me/telegram-link-code`, `GET/DELETE /users/me/telegram-link`) — account linking
- `apps/api/src/modules/telegram/helpers/i18n.ts` — Telegram-specific copy over the shared bot dictionary `common/bot-i18n/shared-messages.ts` (11 languages, resolved from `user.language`)
- `apps/api/src/modules/telegram/telegram.service.ts` — `TelegramService`, the **ops** notifier (not the assistant bot)

## Key concepts
- **Handlers** — among them `ChatHandler` (AI chat), `VoiceHandler` (Whisper transcription, then forwards the text to `ChatHandler.processMessage`), `PhotoHandler` (OCR receipt scan, photos and documents), `CommandHandler` (`/start`, `/link`, `/help`, `/usage`, `/account`, `/newchat`, `/unlink`, `/digest`), `ExpenseHandler` (`/expense`), `IncomeHandler` (`/income`), `CategoryHandler` (`/category`, `/categories`), `CategorizeHandler` (`/categorize`), `PurchaseRequestHandler`.
- **Utility bills and payment schedules** — `PhotoHandler` reads them a second time through `BotReceiptUtilityService`; callbacks `plan_add:{id}` / `plan_skip:{id}`. See [utility-bill-readings](features/utility-bill-readings.md).
- **Webhook or long-polling** — with `TELEGRAM_WEBHOOK_URL` set, the bot registers `<url>/telegram/webhook` with `TELEGRAM_WEBHOOK_SECRET` as Telegram's `secret_token`, and the controller checks it; without it the bot long-polls (dev).
- **Account linking** — the app issues a link code; `/link <code>` binds the Telegram user to the app user, and subsequent messages are scoped to the linked account (`/account` switches it). The code is matched across ALL users, so its strength is the account's protection: 8 characters from an alphabet without 0/O/1/I/L, every attempt counted in Redis per chat identity and per platform before the lookup, failing closed, and claimed with `updateMany({id, usedAt: null})` so two racing redemptions cannot both link — `common/utils/bot-link-code.ts`, shared with WhatsApp and Slack ([ABA-808](https://github.com/micode-ai/ai-budget-assistant/issues/846)). Viewer role is carried on the user state and write handlers check it.
- **AI usage tracking** — through `UsageTrackingService.trackAiUsage`: chat 1.0 per message, voice 1.0 for the transcription plus 1.0 for the forwarded chat, OCR 2.0, a confirm-button press 0.5. On the limit the user gets the localized `aiLimitReached` message.
- **Redis-backed mid-flow state** — every pending flow lives in `CacheService` under `telegram:*` keys with a TTL: `telegram:pa:{shortId}` (pending AI action, 1800 s), `telegram:receipt:{receiptId}` (pending receipt, 1800 s), `telegram:dupscan:{scanId}` (receipt held behind a duplicate warning), `telegram:awaiting_date:{telegramUserId}`, `telegram:awaiting_item_edit:{telegramUserId}` and `telegram:awaiting_fuel_odo:{telegramUserId}` (typed-input cursors, 600 s, mutually exclusive), `telegram:fuel_offer:{offerId}` ("⛽ Add to fuel log" after a fuel receipt, callbacks `fuel_log:`/`fuel_skip:` — [vehicle-fuel-log](features/vehicle-fuel-log.md), ABA-830), `telegram:catz:{telegramUserId}` (categorize session), and for a long receipt in several photos (no timers; a photo while a confirmation is pending asks "continuation or new") `telegram:receipt-latest:{chatId}:{userId}`, `telegram:scan:{tmpId}`, `telegram:receipt-busy:{receiptId}` with callbacks `receipt_part:{receiptId}:{tmpId}` / `receipt_new:{tmpId}` — [long-receipt](features/long-receipt.md). Mirrors WhatsApp's `wa:*` keys.
- **Which account a write goes to** ([ABA-812](https://github.com/micode-ai/ai-budget-assistant/issues/850)) — the bot writes to its own linked account (`defaultAccountId`), never the one open in the app, which only the device knows. Every write it proposes or saves (chat proposals and their confirmation, `expense`/`income` replies, the receipt card and the saved receipt) ends with `accountFooter()`'s `Account: <name> · change: <cmd>` line when the user has more than one account (`multiAccount` from `getLink`). An account named in a message is used only as a WHOLE word (`common/utils/bot-account.ts`, shared by all three bots), and the pending action stores that proposal's `accountId`: confirm and reject must use it, never the account linked at confirm time — the conversation lives in the proposal's account, and that account is the one the message showed. Telegram also registers a localized command menu at startup (`helpers/bot-commands.ts`, `/account` first).
- **`/group` (ABA-658)** — `GroupHandler` renders `GroupBotService`'s flow for adding an expense to a shared group: callbacks `gp:{draftId}:{index}` / `gc:` / `gx:`, drafts under `telegram:grp:{id}`; the account viewer role is deliberately not checked (groups are not account-scoped). See [shared-groups](features/shared-groups.md#from-the-bots-aba-658).
- **Short callback ids** — Telegram's `callback_data` is capped at 64 bytes, so a pending action is stored under a short id and only that id rides in the button.
- **Ops bot is separate (ABA-319)** — `TelegramService` reads `OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID` for registration, subscription, referral and request-a-bank alerts; the assistant bot's `TELEGRAM_BOT_TOKEN` never carries them, and `TELEGRAM_CHAT_ID` is legacy/unused by the API. With `OPS_*` unset, ops alerts are skipped — never leaked to the assistant bot.

## Invariants
- **No module-level `Map` for mid-flow state.** It was wiped on every deploy restart, orphaning any in-flight confirmation or receipt scan (tech-debt `telegram-handlers-in-memory-state`, closed). New flow state goes into `CacheService` with a TTL.
- **Write a mutated cached object back.** With a `Map`, `handleDateInput` mutating the pending receipt's `date` persisted for free by reference; a Redis read is a fresh deserialized copy, so the handler must `cache.set` it again or the edit silently reverts on the next read. The same applies to every handler that edits a cached object.
- **Markdown tables become lists** before the HTML conversion (`markdownTablesToLists`, ABA-950): Telegram has no table syntax. See [chat-architecture](features/chat-architecture.md).
- **A new string shared by two or more bots goes in `common/bot-i18n/shared-messages.ts`**, not into this bot's `helpers/i18n.ts`.

- **The webhook always carries a secret.** In webhook mode the bot registers `TELEGRAM_WEBHOOK_SECRET`, or a random per-process secret when it is unset, as Telegram's `secret_token`; `verifyWebhookSecret` compares it timing-safely and rejects everything in long-polling mode, where Telegram never calls the endpoint. Before ABA-626 an unset secret made the public webhook accept forged updates.
- **The bot connects over IPv4 only, and never gives up ([ABA-1008](https://github.com/micode-ai/ai-budget-assistant/issues/1051)).** With both address families Node allows the IPv4 attempt 250 ms; the stalled event loop during app startup overruns it, and the container has no IPv6 route, so `getMe` failed with an empty `reason:`. It was tried once, which left the bot dead for a day behind a healthy API. Keep `family: 4` on the Telegraf agent, and route every failure through `onConnectionLost` (backoff 5–60 s, ops alert after 3 in a row, recovery message after 30 s stable). A successful one-off request from the container does not disprove this fault: it only happens during startup.
- **`GET /api/v1/health/telegram-bot` is 503 while the bot is down.** It is separate from `/health` on purpose: the container HEALTHCHECK must not restart the API over a dead bot. The external `uptime-check.yml` probe also covers the case where the server cannot reach Telegram to send its own alert.

## Cross-references
- Talks to: `ai-features` — `ChatHandler` and `VoiceHandler` call `ChatService` / `WhisperService` directly
- Talks to: Telegram Bot API via Telegraf
- Shares: AI usage limits with the mobile `ai-features` module

## Where to look first
Bot message handling → `apps/api/src/modules/telegram/` handler files. Localisation issues → `helpers/i18n.ts` and `common/bot-i18n/shared-messages.ts`. Ops alerts → `telegram.service.ts` and `.github/workflows/uptime-check.yml`.

## History
ABA-319 (ops bot split) · ABA-462 (shared bot i18n) · ABA-482 (receipt line-item editing) · ABA-1008 (self-reconnect and outage alert) · tech-debt `telegram-handlers-in-memory-state` (Redis-backed state).

## Charts
`/stats` opens a type then period picker and sends a PNG chart; see [bot-charts](features/bot-charts.md).
