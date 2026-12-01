---
id: revolut-csv-import
title: 'Revolut CSV statement import'
status: building
priority: P2
created_at: 2026-05-30
jira_ticket:
orchestration_run: 909c81ff-dd1d-4367-bffe-8b0cadc78c59
---

# Revolut CSV statement import

## User story
As a Revolut user, I want to import my bank statement CSV into AI Budget Assistant, so that I don't have to enter transactions manually after a month away.

## Value hypothesis
Revolut is one of the largest neobanks in Europe (especially Poland, where the app is primarily used) with tens of millions of users. The import screen comment explicitly calls out Revolut as planned. Revolut's CSV export (downloadable from the app under "Statements → CSV") is well-documented and structured. Adding a Revolut parser would make the import feature meaningfully more useful for a large segment of the target audience.

## Sketch
- Add `revolut.parser.ts` in `apps/api/src/modules/import-bank/parsers/` implementing `BankParser` interface.
- Revolut CSV format: columns `Type`, `Product`, `Started Date`, `Completed Date`, `Description`, `Amount`, `Fee`, `Currency`, `State`, `Balance`. Detection: `Started Date` + `Completed Date` + `Balance` combo.
- Map `COMPLETED` rows only; skip `DECLINED`/`REVERTED`. `Amount` is signed (negative = expense). Fee already folded into amount in Revolut exports.
- Handle FX: same `pairFxRows` logic — Revolut includes exchange transactions as paired rows (debit in original currency + credit in converted currency).
- Register in `registry.ts`; add `{ id: 'revolut', label: 'Revolut' }` to `BANKS` array in the mobile import screen.
- Add merchant category hints for common Revolut transaction descriptions to `merchants/merchants-pl.ts`.

## Open questions
- Does Revolut's "Exchange" statement type need special handling like Wise FX? Need a sample export to confirm.
- Do Polish Revolut accounts export in PLN or the original transaction currency? Affects FX pairing logic.
- Should we hide it until tested against a real export (like ING/Millennium/Pekao)? Probably yes — mark visible only after a real-file test.

## Cost estimate
2–3 days: parser implementation, detection logic, FX pairing, unit tests with a sample CSV, BANKS visibility.
