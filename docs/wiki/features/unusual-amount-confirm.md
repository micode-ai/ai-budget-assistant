# Unusual amount confirm at entry

## What this is
On saving a new expense, an amount at least 10x the category's usual triggers one "Did you mean 12.50?" prompt (use suggestion / keep as typed). Catches typos before they reach budgets.

## Entry points
- `apps/mobile/src/features/expenses/unusualAmount.ts` — pure detector, spec in `__tests__/`
- `apps/mobile/src/components/expenses/create/ExpenseCreateForm.tsx` — `handleSubmit`
- `apps/mobile/src/stores/unusualAmountSettingsStore.ts` — toggle, shown in Data settings
- Contract: unusual-amount-confirm-at-entry (local docs/contracts note)

## Invariants
- Never blocks: both buttons save. The re-entrant `handleSubmit` passes `skipUnusualCheck`, so a save prompts at most once.
- History is same category AND same currency, excluding debts, deleted and planned rows; too little history means silence, to avoid nagging.

## Known gaps
Voice/chat confirm cards, merchant medians and thresholds tuned on real data are not done. The create save path has no inline budget warning, so there is no double prompt today.

## History
[ABA-938](https://github.com/micode-ai/ai-budget-assistant/issues/979)
