# Receipt OCR

## What this is
The model reading of a receipt: a photo, several photos of one long receipt, a PDF or plain text goes
in, an unsaved `ReceiptExpense` for the confirm card comes out. The app, the three bots and inbound
mail all use it.

## Entry points
- `apps/api/src/modules/ai/services/ocr.service.ts` — the entry points (`parseReceipt`, `parseReceiptParts`,
  `parseReceiptPdf`, `parseReceiptText`), the model call with its one corrective re-read
  (`readReceipt`) and the duplicate check
- `apps/api/src/modules/ai/utils/receipt-prompt.util.ts` — everything the model is sent: system prompt, response schema,
  per-request user text, locale date formats, the correction note, URL stripping
- `apps/api/src/modules/ai/utils/receipt-normalize.util.ts` — everything done to what it answers:
  `validateAndNormalizeReceipt`, `normalizeDate`, `buildCanonicalNameFallback`
- `apps/api/src/modules/ai/services/receipt-finalizer.service.ts` and `receipt-pdf.service.ts` — what happens after the
  reading, and PDF text and page rendering

## Invariants
- The system prompt carries nothing per request (no date, language, categories or note): it is the
  cacheable prefix. Per-request data goes in `buildReceiptUserText`.
- Text input (an e-mail body, a text-layer PDF) is never attested, whatever the caller asks, and its
  URLs are removed before the model sees it. It is attacker-written.
- The normalize util takes the caller's logger and holds no state. It does mutate the object it is
  given.
- A wording change goes to the prompt util and a parsing fix to the normalize util; `OcrService`
  only orchestrates.

## History
[ABA-1061](https://github.com/micode-ai/ai-budget-assistant/issues/1104) — prompts and normalization
moved out of the service after it grew back past its earlier split.
