---
id: merchant-category-auto-learning
title: 'Merchant-to-category auto-learning from user corrections'
status: building
priority: P1
created_at: 2026-06-09
jira_ticket:
orchestration_run: a9ac704b-6545-44e0-b474-d8d969886a1a
---

# Merchant-to-category auto-learning from user corrections

## User story
As a user who imports bank statements or scans receipts regularly, I want the app to remember the category I assigned to a merchant the first time, so that I never have to manually fix the same merchant's category twice.

## Value hypothesis
Every import (Wise, mBank, Revolut, etc.) runs rows through `MERCHANT_CATEGORY_HINTS` — a static list of ~40 brand hints. For merchants not in that list, the row lands in an unhelpful default category. When a user fixes "Amazon" → "Shopping" or "Żabka" → "Groceries" they're silently teaching the system, but that knowledge is thrown away. The next import of the same merchant triggers the same manual fix. A local user-specific merchant→category map persists these corrections at zero AI cost and eliminates the most repetitive part of post-import cleanup.

## Sketch
- Add a `merchant_category_rules` table (or SQLite-only table on mobile) with `(accountId, merchantNormalized, categoryId)` — `merchantNormalized` is the same trim+lowercase form used by `resolveExistingMerchant`.
- On every manual category change on an expense that has a non-empty `merchant` field, upsert the rule.
- On new expense creation (manual form, import commit, OCR confirm): after the static `MERCHANT_CATEGORY_HINTS` lookup, apply user rules as a higher-priority override.
- Settings → Merchants screen (`app/settings/merchants.tsx`) can show and delete learned rules in a "Category rules" sub-section.
- No server-side ML or AI credits needed — pure deterministic lookup.

## Open questions
- Should the rule be stored on the server (so it syncs across devices) or SQLite-only (device-local, simpler)?
- When a user renames a merchant, should rules for the old name be migrated to the new one?
- What if a user assigns different categories to the same merchant on different occasions (e.g., "Lidl" as both Groceries and Household)? Last-write wins, or prompt for confirmation?

## Cost estimate
2–3 days: migration + SQLite schema + apply-rule logic in import commit / expense create / OCR confirm + merchants settings sub-section + i18n for 9 locales.
