# Contract: repeat expense

**`buildRepeatExpenseData(source, tagIds, now)`** (`apps/mobile/src/features/expenses/repeatExpense.ts`) returns the `addExpenseToStore` payload for a "Repeat": amount, currency, description, merchant, category, project, tags, `date = now`, `source: 'manual'`, `isRecurring: false`.

**`canRepeatExpense(e)`** — false for deleted, planned, split-receivable and debt rows.

**Flow** — expense detail → Repeat button (editors only) → `getTagsForExpense` → `expenseStore.addExpense` (fresh `generateUUID()` id = new clientId; offline-first, queued like any create) → `router.replace` to the new row with `edit=true`.

**Invariants**
- Not copied: receipt images, line items, splits, debt/refund links, recurring series (`recurringId`), `externalRef`, notes, location, discount/deposit, worth-it rating.
- Description IS copied (it is usually the habit's label); the user edits it on the opened row.
- Encryption: the copy is a normal local create, so the sync push path's `maybeEncrypt` applies unchanged; no server change.
- Never reuse the source's `id`/`clientId`.
- Not done yet: desktop keyboard shortcut, swipe action, "Frequent" strip.
