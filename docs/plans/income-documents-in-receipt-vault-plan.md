# Income documents in the receipt vault — plan

Idea: `docs/product-ideas/income-documents-in-receipt-vault.md` · contract: `docs/contracts/income-documents-in-receipt-vault.md`

## Decisions on the open questions
- **Name**: the screen stays "Receipts"; an Expenses / Income switch is added. Renaming touches navigation, quick actions and help in 11 languages for no new ability.
- **Who sees income files**: only the member who added the income, as today (ABA-1032). No exception for the owner or for an author who left.
- **100 MB cap**: one shared budget, income files written first (small and irreplaceable in a tax hand-over); the Income tab exports them alone, so no other split is needed.

## Tasks
- [x] API: `IncomeVaultService` (list, export plan, ZIP writing) and `IncomeVaultFiltersDto`
- [x] API: `GET /incomes/documents`, `GET /incomes/documents/export`
- [x] API: `includeIncome=true` on `GET /expenses/receipts/export`
- [x] API: unit tests
- [x] Mobile: `lastYear` period preset
- [x] Mobile: income mode (switch, hook, phone list, desktop table, open file, export)
- [x] Mobile: "include income files" toggle on the expense export
- [x] Mobile: i18n in 11 locales, unit tests
- [x] Verify: API tests, mobile tests, typecheck
- [x] Docs: wiki, user_docs x 11, help content; idea status
