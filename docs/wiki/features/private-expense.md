# Private expense in a shared account

## What this is
A member of a shared account hides what an expense was (a gift, a surprise) while its amount still
counts in totals and budgets. Optionally it opens itself on a chosen day.

## Entry points
- `apps/api/src/common/privacy/private-expense.middleware.ts` — redaction, probe filtering, write guard.
- `apps/api/src/common/privacy/privacy-context.ts` — viewer/actor, `runRedacted`, `visibleExpenseWhere`.
- `apps/api/src/modules/expenses/expense-privacy.util.ts`, `private-reveal.cron.ts`.
- `apps/mobile/src/features/expenses/privateExpense.ts`, `apps/mobile/src/components/expenses/PrivateExpenseField.tsx`.

## Key concepts
Redaction is one Prisma middleware, not a per-endpoint filter. A global interceptor records
`req.user.id`; the middleware strips every `Expense` result (nested relations included) that is
private and not the viewer's. It also filters line items, tags, documents and receipt parts, and
narrows any query that filters, sorts or groups by a hidden column, so search cannot confirm a value.

Other members keep amount, date, category and author. The amount reaches their device because totals
are summed there; the app masks it. There is no account-owner override.

## Invariants
- **No context means redacted.** Bots, crons and MCP see private rows as "Private expense", the
  author's own included. Do not "fix" that by defaulting to the account owner.
- **A result shared between members is built in `runRedacted`** (account-keyed cache, stored alert or
  insight, AI prompt). Without it the author's request fills the cache and others read it.
- **A restore of rows the server hid itself runs in `runWithoutActor`**, or another member's private row is
  skipped and stays deleted. Never with ids from a request.
- **`$queryRaw` bypasses the middleware** — never select expense or line text in raw SQL.
- **A model that returns expense detail on its own** (not nested under `Expense`) needs handling:
  category split notes in `/sync/pull`, comments and edit history each check explicitly.
- **Anything that copies expense text elsewhere** (push, feed event, rule, debt row) must skip a
  private expense. The middleware cannot redact a copy.
- A backup or export leaves out other members' private rows (`visibleExpenseWhere`): a redacted row
  in a file would overwrite the real one on restore.
- **A push to another member is computed as that member** (`runAsViewer`). Merchant caps summed the
  author's private purchase and sent the merchant and amount to the cap's owner.
- **A duplicate check on `externalRef` runs in `runExternalRefLookup`.** The ref is unique per account,
  so a hidden holder would otherwise fail the insert and roll back the whole import.
- **A bulk write is narrowed only by keys that reveal something.** Filtering on `encryptedPayload` does
  not, and narrowing by it left other members' private rows in a merged, deleted category.
- **The middleware does not narrow a filter through a relation** (`refundOfExpense: { merchant }`): add
  `viewerExpenseWhere()` there.
- SQLite `is_private` is nullable so a row that never learned the flag is not re-pushed as `false`.

## Known gaps
- Figures are masked in the transaction lists and detail view only; drill-down, map and merchant
  screens show the amount beside "Private expense".
- The amount and category can be worked out from totals. Accepted.
- Not offered for personal, encrypted or trip accounts, debts, recurring or group rows.
- The test suite mocks Prisma; the middleware was exercised against a real Postgres once, by hand.

## History
[ABA-1003](https://github.com/micode-ai/ai-budget-assistant/issues/1046) — built from the product idea `private-expense-in-shared-account`.
