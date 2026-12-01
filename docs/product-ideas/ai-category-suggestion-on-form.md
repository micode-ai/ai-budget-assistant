---
id: ai-category-suggestion-on-form
title: 'AI category suggestion while typing on the expense form'
status: dropped
priority: P1
created_at: 2026-05-27
jira_ticket:
---

# AI category suggestion while typing on the expense form

## User story
As a user who enters expenses manually, I want the app to suggest a category as I type a description or merchant name so that I can tap once to accept instead of scrolling through a list every time.

## Value hypothesis
OCR and voice input already use AI/pattern-matching to suggest categories automatically — but manual entry gets no help at all. Users who log daily coffee, grocery runs, or fuel have to open the category picker every single time. Bringing the same hint logic to the manual form reduces the friction that discourages consistent categorization. Better-categorized data directly improves the Analytics tab accuracy.

## Sketch
- Add a debounced (300 ms) suggestion trigger in `expense/new.tsx` that fires when `description` or `merchant` changes and has ≥ 3 characters.
- Reuse the `MERCHANT_CATEGORY_HINTS` map already in `apps/api/src/modules/import-bank/merchants/merchants-pl.ts` and the equivalent Wise import hints — expose them in `packages/shared-utils` so the mobile app can match client-side without a network call.
- Show a single-chip "Suggested: Groceries →" tap-to-accept row below the category picker, only when a match is found and no category is already selected.
- If no local hint matches, fall back to a lightweight `POST /ai/suggest-category` endpoint (description + merchant + user's category list → top-1 pick, cached by merchant string in Redis 24 h, counts as 0.5 AI usage credits).
- Dismiss the suggestion chip immediately when the user manually picks a different category.

## Open questions
- Should the API fallback be opt-in (users on free tier shouldn't burn credits silently)?
- Should it also work on the income form (income has no merchant field but has description)?
- Does this replace or complement the existing OCR/voice auto-fill path?

## Cost estimate
2–3 days: shared-utils merchant hints extraction + form chip UI + optional API endpoint + Redis caching.
