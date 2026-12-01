---
id: fuel-receipt-litres-ocr-prefill
title: 'Prefill litres and price per litre from a fuel receipt scan'
status: building
priority: P2
created_at: 2026-11-18
jira_ticket:
orchestration_run: 254b2be8-f8fc-4af8-880c-ee3650578feb
---

# Prefill litres and price per litre from a fuel receipt scan

## User story
As a driver, I want a scanned fuel receipt to fill in the litres, the price per litre and the fuel log entry for me, so that I get consumption figures without typing each fill-up.

## Value hypothesis
Consumption and cost-per-km need a litres entry on every fill-up (ABA-796, ABA-804), and typing litres at the pump is the step people skip. A fuel receipt already carries the litres, and a gap in the log breaks the full-tank method. OCR prefill is listed as a gap in `docs/wiki/features/vehicle-fuel-log.md`.

## Sketch
- Extend the receipt OCR result with an optional `fuel: { litres, pricePerLitre, fuelType }` block for fuel-station receipts, read from the line item, never computed by the model.
- After save, a card offers "Add to fuel log for <vehicle>" with litres prefilled and only the odometer left to enter.
- The vehicle comes from the account's single vehicle or the last one used.
- Validate that litres x price is within a tolerance of the line amount, otherwise leave the fields empty.
- The bots' receipt confirmation reuses the same extraction rather than a second implementation.

## Open questions
- Receipt layouts vary, so a sample set of Polish stations is needed to measure the hit rate.
- Is the odometer worth a second prompt, or does the log accept a fill-up without it?
- Should a fill-up in another currency (abroad) still count toward consumption?

## Cost estimate
About 4-5 days: OCR schema and validation, the confirmation card, tests with real receipts.
