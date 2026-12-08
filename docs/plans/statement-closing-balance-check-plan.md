# Plan: statement closing-balance check (`statement-closing-balance-check`)

Scope decision: the main path is the deterministic check for files that carry a running balance
(Revolut CSV first). Other parsers opt in by returning `balances` from `parse()`. The AI-PDF path
already has `extractionWarning` (`ai/balance-check.ts`) and is left alone. The optional
"add adjustment" action and mobile UI card are follow-ups.

- [x] 1. Plan (this file)
- [x] 2. Contract `docs/contracts/statement-balance-check.md`
- [x] 3. Shared type `BalanceCheck` + `BankImportPreviewResponse.balanceCheck`
- [x] 4. Pure util `utils/statement-balance-check.ts` + spec
- [x] 5. `ParserResult.balances`; Revolut extracts per-currency opening/closing
- [x] 6. Wire into `ImportBankDedupService.buildPreviewResponse`
- [ ] 7. Follow-up: mobile preview card + i18n (11 locales), PL CSV "Saldo po transakcji" parsers, adjustment via wallet true-up
- [x] 8. Wiki page + log, idea status `building`
