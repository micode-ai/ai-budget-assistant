# Loan interest rate changes (idea `loan-interest-rate-change-history`)

Contract: `docs/contracts/loan-interest-rate-change-history.md`.

## Decisions
- Changes are a JSON list on `Loan` (`rateChanges`), not a child table: the device computes the whole
  schedule and no query ever looks inside the list.
- `annualRate` stays the rate the loan started with.
- Each change keeps either the term (default) or the instalment.
- Not built: the reminder when a fixed-rate period ends (loans are not wired into reminders at all).

## Tasks
- [ ] shared-types: `LoanRateChange`, `Loan.rateChanges`
- [ ] API: column + migration, DTO validation, service, tests
- [ ] Maths: segmented `buildSchedule`, `rateChangeEffects`, overpayment on the segmented schedule, tests
- [ ] UI: Rate changed card on the loan screen (phone and desktop share it), form hint
- [ ] i18n: 11 locales
- [ ] Verify: tests, typecheck, review
- [ ] Idea status, wiki, user docs x 11, help content, issue, commit
