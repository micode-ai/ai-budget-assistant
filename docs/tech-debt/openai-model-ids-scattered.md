---
id: openai-model-ids-scattered
title: 'OpenAI model ids are hardcoded in six files besides model-resolver.ts'
status: closed
priority: P3
module: 'apps/api'
created_at: 2026-12-24
orchestration_run: 186281bf-31fd-41b9-9b53-640b1118d668
---

# OpenAI model ids are hardcoded in six files besides model-resolver.ts

## What's wrong
`apps/api/src/modules/ai/services/model-resolver.ts` holds `AI_MODEL_MAP` and `CHEAP_MODEL`, but `ocr.service.ts` (`OCR_RECEIPT_MODEL`), `price-tag.service.ts`, `leaflet-push-match.service.ts`, `leaflet-reader.service.ts`, `whisper.service.ts` and `voice-digest/tts.service.ts` each declare their own model constant.

## Why it matters
OpenAI retirements forced three migrations in a row (ABA-1011, ABA-1012, ABA-1013). Each meant finding every literal; a missed one fails only at runtime, on the retirement date, in that one feature.

## Proposed fix
- Move all model ids into one `ai-models.ts`, keyed by purpose (chat, cheap, receipt OCR, price tag, leaflet read, leaflet match, transcribe, speech).
- Keep the benchmark comments next to each entry.
- Add a spec that fails on a model-id literal anywhere else under `apps/api/src`.

## Files involved
- `apps/api/src/modules/ai/services/model-resolver.ts`
- `apps/api/src/modules/ai/services/ocr.service.ts`
- `apps/api/src/modules/ai/services/price-tag.service.ts`
- `apps/api/src/modules/ai/services/whisper.service.ts`
- `apps/api/src/modules/leaflets/leaflet-push-match.service.ts`
- `apps/api/src/modules/leaflets/leaflet-reader.service.ts`
- `apps/api/src/modules/voice-digest/tts.service.ts`
