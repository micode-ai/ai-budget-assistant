# Unfinished expense drafts

## What this is
A half-filled add-expense form survives an interruption: it is kept on the device and offered again
by a "Resume draft" row above the transaction list (phone and desktop web) and by long-pressing the
add button.

## Entry points
- `apps/mobile/src/features/expenses/expenseDraft.ts` — the draft's shape, expiry, what counts as a change
- `apps/mobile/src/features/expenses/expenseDraftSession.ts` — what one open form may write or delete
- `apps/mobile/src/stores/expenseDraftStore.ts` — MMKV storage (`localStorage` on web)
- `apps/mobile/src/hooks/useExpenseDraft.ts` — wiring into `ExpenseCreateForm`
- `apps/mobile/src/components/expenses/ResumeDraftRow.tsx`
- Contract: `docs/contracts/unfinished-expense-drafts.md`

## Key concepts
- One draft per user and account, written on every change (a killed app runs no unmount).
- The draft keeps the hand-off prefill, so a resumed debt repayment, series or captured
  notification still saves as one.
- A resume is the ordinary create form opened with `resumeDraft=1`.

## Invariants
- **A new field on `ExpenseCreateForm` is added to `ExpenseDraftValues`, to the `values` object and
  to the field's initial state**, or a resumed expense silently loses it.
- **Device only.** Never synced, never sent to the API; cleared on account switch and sign-out.
- **The draft is released right after `addExpense` resolves**, not at the end of the submit: a later
  failure must not leave a draft that creates the expense a second time.
- **A form deletes only a draft it wrote or resumed.** Saving an unrelated expense puts an older
  draft it had overwritten back.
- **Values that arrive on their own are not a user change** (location, equal trip shares);
  otherwise merely opening a prefilled form creates a draft. A member taken out of an equal split
  is tracked separately.
- **A resumed private draft stays private while the encryption tier loads** (`keepsPrivateChoice`):
  "not known yet" is not "not offered", and dropping the flag would show the expense to everyone.
- A resumed expense keeps the location it was entered at. A place set by hand counts as a change
  (`placeTouched`), a GPS fix does not.

## Known gaps
- No receipt photo: the add-expense form never held one (the scan's "Edit" passes text fields).
- No draft for incomes.
- One slot: a second abandoned expense replaces the first.
- MMKV rather than a SQLite table, so phone and web share one store and no migration exists.

## History
- [ABA-1007](https://github.com/micode-ai/ai-budget-assistant/issues/1050) — introduced.
