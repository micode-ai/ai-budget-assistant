---
id: income-voice-input
title: 'Voice and receipt capture for income entries'
status: building
priority: P2
created_at: 2026-06-02
jira_ticket:
github_issue: https://github.com/micode-ai/ai-budget-assistant/issues/190
orchestration_run: 64695c4f-a09e-4966-9dc6-0b8683250914
---

# Voice and receipt capture for income entries

## User story
As a freelancer or self-employed user, I want to add income by speaking ("received 500 from client X today") or by photographing an invoice, so that I can capture payments as quickly as I can capture expenses.

## Value hypothesis
The app has full voice input (`app/expense/voice.tsx`) and OCR receipt scanning (`app/expense/receipt.tsx`) for expenses. Income has neither — only a manual form. Freelancers, contractors, and small-business users regularly photograph invoices and could describe payments verbally. Closing this gap makes income capture as frictionless as expense capture, and the infrastructure (Whisper transcription, OCR service, `VoiceHandler`/`PhotoHandler` in Telegram) is already in production.

## Sketch
- Create `app/income/voice.tsx` mirroring `app/expense/voice.tsx`: record audio → Whisper transcription → `POST /ai/chat` with income-creation intent → parsed `amount`, `categoryId`, `description`, `merchant` prefilled on the income form.
- Create `app/income/receipt.tsx` mirroring `app/expense/receipt.tsx`: camera/file picker → `POST /ai/ocr` → pre-fill income form fields (amount, description, date).
- Add Voice and Receipt entry points to the home screen quick-add widget (currently shows only the expense shortcuts) and to the `income/new.tsx` FAB area (same icon row as the expense form).
- Reuse `WhisperService` and `OcrService` — no new API surface needed.
- Add `voice` source to `Income.source` enum (mirrors `ExpenseSource`) if not already present.

## Open questions
- Does `IncomeSource` enum currently exist? Expense has `ExpenseSource` (manual/voice/ocr/import) but `Income.source` may be absent — check the Prisma schema before the migration.
- OCR on invoices is noisier than on receipts (multiple line items, tax rows) — should the first version only extract the total and date, ignoring line items?
- Should the Telegram `PhotoHandler` and `VoiceHandler` bots auto-route to income when the text says "received" / "invoiced" / "payment from" rather than assuming expense?

## Cost estimate
2–3 days: two new screens (thin wrappers over existing services) + widget/form entry points + source enum migration + i18n for 8 locales.
