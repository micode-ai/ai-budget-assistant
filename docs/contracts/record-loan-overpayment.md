# Contract: recorded loan overpayments

Extends `docs/contracts/loan-and-mortgage-schedule.md` and `loan-interest-rate-change-history.md`.

## Types (`packages/shared-types`)
```ts
interface LoanOverpayment {
  date: string;                 // YYYY-MM-DD, the day the bank took the money
  amount: number;               // > 0, loan currency
  keep: 'term' | 'instalment';  // 'instalment' = shorter term, 'term' = lower instalment
  expenseId?: string | null;    // the expense that paid it
}
interface Loan { /* … */ overpayments: LoanOverpayment[] }   // ascending by date
interface LoanOverpaymentCandidate { id: string; date: string; amount: number; title: string }
```

## API
- `overpayments` is optional on `POST /loans` and `PATCH /loans/:id`. A PATCH replaces the whole list;
  omitting it keeps it; `null` is rejected. At most 100 entries, none before `startDate` (400). Several on
  one date are allowed. Stored in `loans.overpayments` (JSONB, default `[]`), returned sorted.
- `GET /loans/:id/overpayment-candidates?date=YYYY-MM-DD&amount=N` → expenses of the account in the loan's
  currency, exactly that amount, dated within 7 days, not planned/deleted/debt, private rows only the
  caller's own. At most 5. JWT + account guard; loan looked up by `(id, accountId)`.
- `payments` (instalment matching) leaves out linked expenses; for an overpayment without a link it leaves
  out at most one payment of exactly that amount within 3 days.

## Maths (`features/loans/amortization.ts`)
- The balance drops by the amount; the first instalment dated after `date` is computed on the new balance
  (no daily proration). `keep` works as for rate changes.
- Same date order: rate change, overpayment, true-up (the bank's balance already includes the payment).
- `loanStatus` takes an overpayment off `remaining` from its date, before the next instalment.
- A payment that clears the balance ends the loan on its date.
- `overpaymentHistory(loan)`: per entry, interest and months saved given the earlier ones, plus totals.
  Computed from the terms: a true-up dated on or after the first overpayment is ignored, because it
  already contains the payments and would hide the saving.
