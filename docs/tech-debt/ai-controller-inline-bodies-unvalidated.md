---
id: ai-controller-inline-bodies-unvalidated
title: 'AI controller request bodies are inline types, so nothing validates them'
status: closed
priority: P2
module: 'apps/api'
created_at: 2026-12-26
orchestration_run: cfe0c71f-5725-4fa2-9bf8-ccc18aeb8307
---

# AI controller request bodies are inline types, so nothing validates them

## What's wrong
`apps/api/src/modules/ai/ai.controller.ts` types most `@Body()` parameters inline (`transcribe`, `parse-expense`, `parse-income`, `categorize`, `chat`, `chat/reject`, conversation flags, OCR text extraction, goal create and update). The global `ValidationPipe` in `main.ts` does nothing for an inline type, so there are no type, presence or length checks. `chat/confirm` works around this by hand. No length cap on the chat `message` was found in the controller or in `chat.service.ts`, and the JSON body limit is 50 MB.

## Why it matters
A missing field turns into a server error instead of a 400 (`Buffer.from(undefined, 'base64')` in `transcribe` throws). These routes call paid models, so an oversized string can reach the model or be stored as a chat message at full size.

## Proposed fix
- Add DTO classes with `class-validator` decorators in `modules/ai/dto/`.
- Cap the length of free-text fields (`message`, `text`, `description`) and of the base64 payloads.
- Check what the mobile app and web build send before enabling them, because `forbidNonWhitelisted` rejects unknown keys.
- Drop the manual key filtering in `confirmAction` once its DTO covers it.

## Files involved
- `apps/api/src/modules/ai/ai.controller.ts`
- `apps/api/src/modules/ai/dto/`
- `apps/api/src/main.ts`

## Progress

### 2026-12-28 — run cfe0c71f-5725-4fa2-9bf8-ccc18aeb8307
Done in ABA-1062 (https://github.com/micode-ai/ai-budget-assistant/issues/1105): DTO classes and length caps for every inline body listed above (and `suggest-project`),
manual filtering in `confirmAction` removed, spec `ai.controller.validation.spec.ts`. Nothing of the finding is left.
