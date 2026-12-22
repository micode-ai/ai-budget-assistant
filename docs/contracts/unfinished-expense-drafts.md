# Contract: unfinished expense drafts

Device-only. No API, no sync, no database table.

## `features/expenses/expenseDraft.ts` (pure)

- `ExpenseDraftValues` — the form's typed state (amount, tip, payment, description, merchant,
  category, tags, project, currency, date, private, recurring, debt, category splits, trip split and its
  excluded members, location, children).
- `ExpenseDraft = { savedAt: number; prefill: ExpenseCreatePrefill; values: ExpenseDraftValues }`.
  `prefill` keeps the hidden hand-off context (debt repayment link, series id, `externalRef`).
- `EXPENSE_DRAFT_TTL_MS` = 7 days. `parseExpenseDraft(raw, now)` → draft, or `null` when
  missing, malformed or expired.
- `hasDraftContent(values)` — anything the user typed or picked beyond currency and date.
- `changesSignature(values)` — stable string; equal signatures mean "nothing changed".

## `stores/expenseDraftStore.ts`

- Scope key `userId:accountId`; MMKV instance `expense-draft-storage` (`localStorage` on web).
- `draft` mirrors the current scope; `setScope(userId, accountId)` loads it (deleting an expired one).
- `read(key)`, `write(key, draft)`, `remove(key)`, `clearAll()`.
- `clearAll()` is called on account switch and logout.

## `hooks/useExpenseDraft.ts`

`useExpenseDraft({ scopeKey, resumed, keepUntouched, prefill, values })` → `{ release() }`.

- Writes when the form has content AND (it differs from its mount state, or it is a resumed
  draft, or a scan hand-off).
- A form that wrote a draft and stops qualifying removes it.
- `release()` after a successful create: no more writes; the draft this form owns is removed, and
  an older draft it had replaced is put back. A failed save never calls it.

## Form input

`ExpenseCreatePrefill.resumeDraft = '1'` — open the form from the stored draft (route param or
`CreateDialog initial`). `fromScan = '1'` — keep the hand-off as a draft even if untouched.

## UI

`components/expenses/ResumeDraftRow` `{ onResume }` — renders nothing without a draft or for a
viewer. Resume, or discard after a confirm.
