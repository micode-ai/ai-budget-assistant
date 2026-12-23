# Contract: loan interest rate changes

Extends `docs/contracts/loan-and-mortgage-schedule.md`.

## Types (`packages/shared-types`)
```ts
interface LoanRateChange {
  date: string;                 // YYYY-MM-DD, the day the new rate applies from
  annualRate: number;           // 0..100
  keep: 'term' | 'instalment';  // what the bank holds constant
}
interface Loan { /* … */ rateChanges: LoanRateChange[] }  // ascending by date
```
`Loan.annualRate` is the rate the loan started with.

## API
`rateChanges` is optional on `POST /loans` and `PATCH /loans/:id`. A PATCH replaces the whole list;
omitting it leaves the list alone; `null` is rejected. At most 100 entries, one per date, none before
`startDate` (400 otherwise).
Stored in `loans.rate_changes` (JSONB, default `[]`), returned sorted. Guards are unchanged.

## Maths (`features/loans/amortization.ts`)
- The first instalment dated **after** `date` is the first at the new rate. An instalment on the day
  itself was accrued at the old one. No daily proration.
- `keep: 'term'` recomputes the annuity over the instalments left.
- `keep: 'instalment'` holds the instalment last charged (or set by a true-up) and moves the payoff date, up to 600 instalments (the last
  takes the rest, and also a leftover under 5% of an instalment). If the instalment would not cover the interest, the term is kept instead.
- True-up: changes dated on or before `balanceAsOf` shape the history and set the rate in force;
  later ones apply to the trued-up balance.
- `ScheduleRow.annualRate` is the rate of that instalment.
- `rateChangeEffects(loan)`: per change, the instalment and payoff date without it and with it
  (earlier changes included in both).
- `overpaymentEffect` adds the extra to every coming instalment of the segmented schedule.

## UI
`RateChangeCard` on `/loans/[id]`: the changes (date, rate, instalment from X to Y or payoff date from A
to B), remove, and for editors a form (rate, date, keep). A change on an existing date replaces it.
A date before the payout date is refused.
