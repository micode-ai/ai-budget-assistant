# Home-currency equivalent on foreign rows

*Hub: [mobile-app](../mobile-app.md)*

## What this is
A muted "≈ 54.10 PLN" line under a transaction amount when its currency differs from the display currency. Shown on `ExpenseListItem`, `IncomeListItem`, the desktop `TransactionRow` and the expense detail card (with an "At today's rate" note).

## Entry points
- `apps/mobile/src/utils/homeEquivalent.ts`, `apps/mobile/src/hooks/useHomeEquivalent.ts`
- Contract: `docs/contracts/home-currency-equivalent.md`

## Invariants
- **Unknown rate hides the line.** The store's `convertAmount` returns the raw amount on an unknown rate; using it here would print a foreign number labelled in home currency.
- **Latest rate only.** The client holds only today's rates, so a past purchase shows an estimate that can differ from server aggregates; hence the tilde and the detail note.
- **Phone and desktop ship together** (ABA-964). Privacy mode is inherited from `formatCurrency`.

## Known gaps
- Per-date rates for past purchases; the merchant page has no per-row amount list to extend.

## History
[ABA-978](https://github.com/micode-ai/ai-budget-assistant/issues/1019) — first version, latest rates only.
