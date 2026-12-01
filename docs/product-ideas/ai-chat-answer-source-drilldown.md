---
id: ai-chat-answer-source-drilldown
title: 'Make the expense rows inside an AI chat answer tappable, so a total can be verified'
status: building
priority: P2
created_at: 2026-09-26
jira_ticket:
orchestration_run: 421db770-8d6f-4fa6-a7aa-160694a02e72
---

# Make the expense rows inside an AI chat answer tappable, so a total can be verified

## User story
As someone who asked the AI assistant "how much did I spend on groceries
last month" and got back a total plus a short list of matching expenses,
I want to tap one of those listed expenses to open its full detail (and
its receipt, if it has one), so that I can verify the number rather than
just trusting it.

## Value hypothesis
`get_expenses`/semantic-search answers (ABA-446/ABA-343) already return
the specific rows that were summed, and `ActionResultCard.tsx`'s
`ExpensesResult` already renders up to 5 of them with description and
amount — but every row is a plain `<Text>`, not a `<TouchableOpacity>`;
there is no `expenseId` wired to a tap handler anywhere in that component.
The same is true of `CategoryBreakdownResult` and `BudgetStatusResult`.
For a feature whose entire pitch is "ask a natural-language question about
your own money," the answer is currently a dead end — a user who wants to
double-check "wait, which receipt was that?" has to leave the chat, go to
the Expenses tab, and manually search for it by date/amount. This directly
works against trust in the assistant's math, which matters more here than
in a typical chatbot: CLAUDE.md's own display-currency and split-aware
category rules exist precisely because getting these numbers subtly wrong
once is costly to trust. A visible, tappable receipt trail is the cheapest
way to make "trust but verify" actually possible.

## Sketch
- Wire each `ExpensesResult`/`CategoryBreakdownResult` row (and the
  per-item rows in `ShieldResult`/`DepositTotalResult`/`DiscountTotalResult`
  where an underlying expense id is already present in `data`) as a
  `TouchableOpacity` that navigates to `app/expense/[id]` using the id the
  tool result already carries — no new backend field needed for
  `get_expenses` itself, since the row objects already are expense
  entities.
- For rows that only carry a merchant/category aggregate rather than a
  single expense id (e.g. `CategoryBreakdownResult`'s per-category totals),
  tapping instead deep-links to the Expenses tab pre-filtered by that
  category + the same date range the chat query used, mirroring how
  filter deep-links already work elsewhere in the app.
- Visual affordance: a chevron or subtle "tap to view" hint, matching the
  existing pattern used by other tappable list rows in the app (e.g. the
  Debts list, transfer history rows) so it doesn't need new interaction
  language.
- Desktop parity is automatic — `ActionResultCard` already takes a
  `desktop` prop and both platforms share this one component.

## Open questions
- For cross-account or split-attributed answers (where the shown amount
  is only the caller's *share* of a split expense, per the
  `attributeToCategories` rule), does tapping through show the full
  original expense with a note about the attributed share, or is that
  confusing without more UI than a quick drill-down warrants?
- Should this apply to bot conversations (Telegram/WhatsApp/Slack) too,
  or is a tap-through inherently a mobile/desktop-app-only affordance
  since bots have no navigable expense-detail screen to land on?
- Is there value in also showing the receipt thumbnail directly inline in
  the chat card for `source: 'ocr'` expenses, or is drilling through to
  the detail screen (which already shows the receipt) enough for v1?

## Cost estimate
2–3 days: tap handlers + navigation wiring on the existing card
components (data is already present), no schema or tool-schema change.
