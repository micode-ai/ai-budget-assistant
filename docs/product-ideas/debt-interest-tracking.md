---
id: debt-interest-tracking
title: 'Optional simple interest on a lent/borrowed debt, so the tracked balance matches reality'
status: dropped
priority: P3
created_at: 2026-09-26
jira_ticket:
---

# Optional simple interest on a lent/borrowed debt, so the tracked balance matches reality

## User story
As someone who lent (or borrowed) money with an agreed interest rate —
common for informal family loans, not just banks — I want the app to
grow the outstanding balance over time by that rate, so that the debt
summary and repayment tracking reflect what is actually owed, not just
what was originally handed over.

## Value hypothesis
A "debt" in this app is not a dedicated entity — it's an `Expense` (lent)
or `Income` (borrowed) row flagged `isDebt`, with `debtContactName` and an
optional `debtDueDate`. `get_debt_summary` and the Debts screen track the
original amount minus repayments, but there's no interest field anywhere
in the schema. That's the right default for most debts (splitting a
dinner bill, "I'll pay you back Friday"), but it silently under-reports
the real amount for the debts people most want tracked precisely — a loan
to a family member with "I'll pay you back with a bit extra," or a small
personal loan with a stated rate. Right now those users either track the
real number in their head (defeating the point of a tracker) or manually
edit the amount periodically, which the app has no support for and which
throws away the original-principal/interest-accrued distinction the debt
summary could otherwise show.

## Sketch
- Add optional fields to the debt columns already on `Expense`/`Income`:
  `debtInterestRatePercent` (annual, simple interest — no compounding for
  v1) and `debtInterestBasis` (`simple` only for v1, leaves room for
  `compound` later). Both nullable/default-off, so every existing debt
  and every debt created without setting a rate is completely unaffected.
- `get_debt_summary` / the Debts screen computes `accruedInterest =
  principal * rate * (daysSinceStart / 365)` alongside the existing
  principal-minus-repayments figure, and shows "Owed: 1,000 zł + 42 zł
  interest = 1,042 zł" rather than folding it silently into one number.
- `create_debt` (AI tool) and the manual add-debt sheet
  (`AddDebtSheet.tsx`) gain an optional "interest rate" field, collapsed
  behind an "Add interest (optional)" toggle so the common no-interest
  case stays a one-line form.
- Repayments still subtract from principal first (or let the user choose
  interest-first vs. principal-first allocation — see open questions);
  either way, the existing repayment flow (`record_debt_repayment`,
  manual repayment entry) needs no structural change, just a slightly
  different balance calculation feeding it.

## Open questions
- Simple interest is easy to reason about and explain in the UI; is it
  worth ever supporting compounding, or is that scope creep for what's
  fundamentally an informal-loan tracker, not a lending product?
- When a partial repayment comes in, does it pay down interest first or
  principal first? This changes the number shown afterward and needs a
  clear, stated rule (mirrors the "report `overBy` verbatim" precedent —
  pick one rule and always narrate it the same way).
- Does this belong on `record_debt_repayment`'s AI copy too, or should the
  AI chat keep debts simple (principal only) and leave interest math to
  the in-app Debts screen only?

## Cost estimate
3–5 days: two nullable columns (no new migration risk — additive, no
backfill needed) + interest calc in the debt summary service + the
optional form field on both the manual sheet and the AI tool schema.
