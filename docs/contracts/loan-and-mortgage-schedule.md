# Contract: loan and mortgage schedule

## `Loan` (`@budget/shared-types`, table `loans`)
| Field | Type | Notes |
|---|---|---|
| id, accountId | string | cascade with the account |
| name | string ≤200 | |
| principal | number > 0 | amount borrowed |
| currencyCode | string | never converted |
| annualRate | number 0..100 | nominal, percent |
| termMonths | int 1..600 | |
| startDate | `YYYY-MM-DD` | disbursement; first instalment is in the following month |
| paymentDay | int 1..31 | clamped to the month's length |
| rateType | `'fixed' \| 'variable'` | informational |
| matchText | string ≤100 or null | merchant/description text of the bank payment |
| balanceOverride, balanceAsOf | number / date or null | set and cleared together |
| payments | `{ date, amount }[]` | read-only, matched expenses |

## API (`/api/v1/loans`, JWT + `X-Account-Id`)
- `GET /` → `Loan[]` (any role)
- `POST /` → `Loan` (not viewer)
- `PATCH /:id` → `Loan` (not viewer); 404 outside the account
- `DELETE /:id` → 204 (not viewer)

**Matching.** Non-deleted, non-planned, non-debt expenses of the account, dated on or after `startDate`, in the
loan's currency, whose merchant or description contains `matchText` (case-insensitive). Empty `matchText` → none.

## Device maths (`apps/mobile/src/features/loans/amortization.ts`, pure)
- `buildSchedule(loan)` → rows `{ index, date, payment, interest, principal, balance }`; annuity, cent
  rounding, the last row absorbs the remainder. With an override, rows after `balanceAsOf` are
  re-amortised from it over the remaining instalments.
- `loanStatus(loan, today)` → remaining principal, interest paid, percent repaid, next row, payoff date.
  An instalment dated today or earlier counts as paid (estimate).
- `overpaymentEffect(loan, extra, today)` → new payoff date, months saved, interest saved. The instalment
  stays, the term shortens.
- `matchedInstalments(rows, payments)` → set of row indexes; a payment marks one instalment whose date is
  within 15 days, if it is at least 90 % of the instalment.
