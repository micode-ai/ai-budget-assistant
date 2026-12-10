# Plan: tip and service charge tracking

Idea: `docs/product-ideas/tip-and-service-charge-tracking.md`. Decision on the open question: a **new
nullable column** `Expense.tipAmount` (mirrors `depositAmount`/`discountAmount`), not a flagged line item —
cheap to aggregate, works for manual entries that have no line items. `amount` stays the TOTAL paid
(bill + tip); `tipAmount` is an "of which" figure, so every existing total keeps meaning "what left my wallet".

## Checklist
- [x] Contract: `docs/contracts/tip-and-service-charge-tracking.md`
- [x] shared-types: `Expense.tipAmount`, `CreateExpenseDto`/update DTO
- [x] Prisma column + migration `20261210100000_add_expense_tip_amount`
- [x] API: DTO (create + update), the three `ExpensesService` write sites, `findAll` select, backup restore
- [x] Mobile SQLite: `tip_amount` column (ALTER), repository insert/upsert/update/map, drizzle schema
- [x] Mobile sync: push on create (store + sync), pull merge
- [x] Expense form: `TipField` (tip input + 5/10/15/20 chips), `features/expenses/tip.ts` + tests
- [x] Detail screen shows the tip; Analytics Quick Insights "Tips" row ("of which")
- [x] i18n in all 11 locales (`tip.*`, `analytics.totalTipsPaid*`)
- [x] Wiki page + log line, user docs
- [ ] Follow-ups (not in this pass): receipt OCR tip/service-charge line prefill (`ocr.service.ts`, `ParsedReceipt`),
      bill split proportional tip sharing (`split-calculator.ts`), tappable tips breakdown via `savings-detail`,
      desktop `ExpenseDialog` display, public API mapper field, chat tool `get_tip_total`.
