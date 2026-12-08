# Contract: statement balance check

Module: `apps/api/src/modules/import-bank/utils/statement-balance-check.ts`

```ts
interface StatementBalance { currencyCode: string; opening: number; closing: number }   // parser output
interface BalanceCheck {
  status: 'match' | 'mismatch';
  currencyCode: string; opening: number; closing: number;
  importedNet: number;      // signed sum of ALL parsed rows (income +, expense -), duplicates and own transfers included
  expectedNet: number;      // closing - opening
  difference: number;       // expectedNet - importedNet, 2dp
  causes: ('parse_errors' | 'duplicates_present')[];
}
computeBalanceChecks(rows, balances, { parseErrors, duplicateCount }): BalanceCheck[]
```

Invariants
- Sums use the RAW parsed rows (before FX pairing and dedup): a row removed as a duplicate or an
  own-account transfer still belongs to the statement's arithmetic.
- Tolerance 0.01. No `balances` from the parser, or no rows in that currency → no check (silent).
- Per currency (Revolut is multi-currency); the result is absent when empty.
- A parser extracting balances must read them in file order; opening = first balance − first amount.
- Never throws; a failure must not fail the preview.
