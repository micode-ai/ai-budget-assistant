# Show a receipt from chat

*Hubs: [ai-features](../ai-features.md) · [telegram-bot](../telegram-bot.md) · [whatsapp-bot](../whatsapp-bot.md) ·
[slack-bot](../slack-bot.md) · related: [chat-architecture](chat-architecture.md), [bot-charts](bot-charts.md),
[long-receipt](long-receipt.md), [receipt-image-memory](receipt-image-memory.md)*

## What this is
"Show me the receipt from the store yesterday" — the `show_receipt` chat tool finds one expense with a
stored receipt photo or PDF and shows it: as photos in Telegram, WhatsApp and Slack, and as a receipt
card in the app (phone and desktop web). Before it existed the model answered that it had no access to
receipt images, which was true of its tools but not of the data.

## Entry points
- `apps/api/src/modules/ai/services/ai-tool-schemas.ts` — the `show_receipt` schema.
- `apps/api/src/modules/ai/services/ai-receipt-tools.service.ts` — `executeShowReceipt`: the lookup.
- `apps/api/src/modules/ai/services/receipt-attachment.service.ts` — `loadFiles`: part 1 + parts 2..N for a bot.
- `apps/api/src/modules/ai/services/chat.service.ts` — passes the attachment through (shared with `show_chart`).
- `modules/{telegram,whatsapp,slack}/handlers/chat.handler.ts` — `sendReceipt`.
- `apps/mobile/src/components/chat/results/ReceiptResult.tsx` — the app card, from `ActionResultCard`.

## Key concepts
**Lookup.** Live expenses of the chat's account with `receiptImage` set, newest `date` then `createdAt`
first, at most 20 looked at. Optional filters: `keyword` (case-insensitive substring of merchant,
description or a live receipt line item), `date` (one calendar day) or `startDate`/`endDate`, `amount`
(±0.005). No arguments shows the newest receipt. The result carries the first match and
`otherMatches`; the model says it is the newest and how to pick another. Not found returns
`found: false` with `reason` `no_match` / `no_receipts` / `encrypted` and a summary for the model to relay.

**Attachment.** The result carries `{ kind: 'receipt', expenseId }` (server PK), typed as
`ChatReceiptAttachment` in the `ChatAttachment` union beside the chart one. `chat.service.ts` puts it on
the response; the narration model sees the row fields without the attachment and id.

**Bots** send after the text reply, never alongside a confirmation card: Telegram one photo or an album
(`replyWithMediaGroup`), PDF/webp as documents; WhatsApp one image message per part (no albums), PDF/webp
via `sendDocument`; Slack one `files.uploadV2` per part. An empty load or a send error -> the shared
`receiptNotAvailable` text.

**App** renders `ReceiptResult` for `actionType === 'show_receipt'`: part-1 thumbnail, merchant, date,
amount, photo count; a tap opens `/expense/<serverId>`, whose receipt section shows every part.

## Invariants
- **Offered on every channel**, unlike `show_chart` (which is filtered out of the app's tool list). The
  app renders the card from `actionResult`, so it needs no attachment support.
- **Encrypted accounts are refused before any expense read** (`encryptionTier >= 1`): merchant and
  description are ciphertext there, so neither search nor narration can work. Tier 2 never reaches the
  model at all.
- **The bot re-checks the account**: `loadFiles` filters by `accountId` and `isDeleted: false`, never
  trusting the id alone.
- **Not cached** in the 10-minute chat read cache — a receipt attached a minute ago must show.
- **The app thumbnail is fetched straight from `GET /expenses/:id/receipt-image`**, never through
  `expenseStore.loadReceiptImage`: that writes the image back to SQLite keyed by the id it was given and
  marks the row pending — with a server id it would touch the wrong row or none. The image is
  materialized to a file on native and released on unmount (receipt-image-memory rule).
- **Nothing the model says about the receipt is invented**: merchant, date and amount come from the row.

## Known gaps
- The keyword is a substring match, not the semantic match `get_expenses` uses. The schema asks the
  model for the Latin store spelling ("Biedronka" for a Cyrillic name); a name it does not transliterate
  misses.
- Action-result cards are not persisted in chat history, so the app card disappears after the
  conversation is reloaded (the assistant's text stays).
- Telegram albums carry no caption; WhatsApp sends parts as separate messages.

## History
[ABA-870](https://github.com/micode-ai/ai-budget-assistant/issues/910) — a user asked the bot to show a
receipt and was told it had no access to receipt photos.
