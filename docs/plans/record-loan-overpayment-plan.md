# Record a real loan overpayment

Contract: `docs/contracts/record-loan-overpayment.md`.

- [x] shared-types: `LoanOverpayment`, `Loan.overpayments`, candidate type
- [x] Prisma column `loans.overpayments` + migration
- [x] API: DTO, service (store, exclude from instalment matching), candidates endpoint, specs
- [x] Mobile maths: events in `buildSchedule`, `loanStatus`, `overpaymentHistory`, matching; tests
- [x] Mobile UI: card on `/loans/[id]` (shared by phone and desktop), API client
- [x] i18n (11), user_docs (11), generated help
- [x] typecheck, tests, review
- [x] Wiki page, idea `status: building`, issue, commit

Decisions: JSON list on the loan (as rate changes); estimate + existing balance correction for bank
differences; no early-repayment fee in this version; phone and desktop share one screen.
