---
id: bot-photo-handlers-triplicated-receipt-flow
title: 'Telegram, Slack and WhatsApp photo handlers each re-implement the same receipt flow (~3,350 lines)'
status: open
priority: P2
module: 'apps/api'
created_at: 2026-12-02
orchestration_run: 72964544-c183-45b6-bea6-2ffef69b723c
---

# Telegram, Slack and WhatsApp photo handlers each re-implement the same receipt flow

## What's wrong
`apps/api/src/modules/telegram/handlers/photo.handler.ts` (1156 lines), `slack/handlers/photo.handler.ts` (1168) and `whatsapp/handlers/photo.handler.ts` (1033) carry near-identical private methods: `scanOrWarn`, `runScan`, `receiptFields`, `accountLine`, `buildCardSummary`, `pointerKey`, `livePendingReceiptId`, `askContinuation`, `peekQuestionScan`, the receipt lock, `continueReceipt`, `replaceCard`, `clearPointer`, `saveReceipt` (~150 lines each), `offerFuelLog`, `handleFuelLogCallback`, `handleFuelSkipCallback`, `handleFuelOdometerInput` and `handleDateInput`. Only the transport (buttons, message update, file download) differs. A shared `BotReceiptFuelService` and `receipt-item-edit.ts` already exist, so extraction has begun but stopped at the edges.

## Why it matters
Every receipt-flow change (multi-part receipts, fuel offer, date edit, category split) must be made three times, and the copies drift. Bugs fixed on one platform have already needed a per-platform follow-up (ABA-482 and ABA-451 were both of this kind). Each file also has its own 700+ line spec.

## Proposed fix
- Extract a platform-neutral `BotReceiptFlowService` holding scan, card summary, pointer/lock, continuation, `saveReceipt` and the fuel offer, parameterized by a small `BotReceiptTransport` interface (send, replace card, buttons, download).
- Keep each platform handler as a thin adapter that maps updates to the flow and renders its own markup.
- Move one method group per PR (start with `saveReceipt` and the fuel offer), keeping the existing specs green, then merge the shared parts of the specs.
- Do it behind the unchanged handler public methods so the webhook controllers need no change.

## Files involved
- `apps/api/src/modules/telegram/handlers/photo.handler.ts`
- `apps/api/src/modules/slack/handlers/photo.handler.ts`
- `apps/api/src/modules/whatsapp/handlers/photo.handler.ts`
- `apps/api/src/common/bot-receipt-fuel.ts`
