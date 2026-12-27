---
id: ocr-service-regrowth
title: 'ocr.service.ts is 1,231 lines, larger than when its split was closed'
status: closed
priority: P2
module: 'apps/api'
created_at: 2026-12-26
orchestration_run: 4f83b024-16f0-40e3-b8a0-4480e5ed6b8d
---

# ocr.service.ts is 1,231 lines, larger than when its split was closed

## What's wrong
`apps/api/src/modules/ai/services/ocr.service.ts` is 1,231 lines. The earlier item `ocr-service-god-file` was filed at 1,118 lines and is marked closed. The file still holds prompt building (`buildReceiptSystemPrompt`, `buildReceiptUserText`), the model call (`readReceipt`), validation and date normalising (`validateAndNormalizeReceipt`, `normalizeDate`) and the image, PDF and text entry points (`parseReceipt`, `parseReceiptParts`, `parseReceiptPdf`, `parseReceiptText`, `extractTextFromImage`).

## Why it matters
It is the largest service in the API and had 16 commits in the last three months. Every scan path, in the app and in the three bots, goes through it, so a prompt change and a date-parsing fix touch the same file.

## Proposed fix
- Move the prompt builders and the date-format helpers to `receipt-prompt.util.ts`.
- Move `validateAndNormalizeReceipt` and `normalizeDate` to a pure `receipt-normalize.util.ts` with its own spec.
- Keep `OcrService` as the orchestrator of the entry points, with its public signatures unchanged.

## Files involved
- `apps/api/src/modules/ai/services/ocr.service.ts`

## Resolution

2026-12-27, run 4f83b024-16f0-40e3-b8a0-4480e5ed6b8d, ABA-1061. Split as proposed into
`modules/ai/utils/receipt-prompt.util.ts` and `receipt-normalize.util.ts`, each with a spec.
`ocr.service.ts` went from 1,242 to 651 lines, public signatures unchanged, no behaviour change.
