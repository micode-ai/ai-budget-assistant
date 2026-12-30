# Desktop transactions screen

*Hub: [mobile-app](../mobile-app.md) · shell: [settings-desktop-shell](settings-desktop-shell.md)*

## What this is

The transactions list rebuilt for a mouse, a keyboard and a wide window at ≥1024px — the first
screen in the desktop design language, deliberately scoped to one screen so the language could be
approved in the product before the rest followed.

## Entry points

- `apps/mobile/src/components/expenses/ExpensesView.{tsx,web.tsx}` — the only file that decides
- `ExpensesMobile.tsx` — today's phone JSX, in exactly one definition; a thin composition of `expenses/mobile/` (`useExpensesMobile` state, header, list empty/map, FAB, bulk bar, bulk sheets, a `*Styles.ts` per piece). A phone feature goes into the owning piece, never back into the route-level body
- `apps/mobile/src/components/expenses/desktop/ExpensesDesktop.tsx` + `ExpensesDesktopDialogs.tsx`
- `apps/mobile/src/features/expenses/desktopTable.ts` — day grouping, subtotals, facet counts,
  `summarise`, `rangeBetween`
- `apps/mobile/src/features/expenses/desktopSelection.ts`
- `apps/mobile/src/features/expenses/useLedgerFacets.ts` — the merged row set, what narrows it, saved views
- `apps/mobile/src/features/expenses/useDesktopCreateDialog.ts` — create dialog and draft resume
- `apps/mobile/src/features/contextHints/useTransactionsHintSlots.ts` — one hint per screen
- `apps/mobile/src/components/expenses/desktop/DesktopTopBar.tsx`, `DesktopBulkBar.tsx`
- `apps/mobile/src/features/expenses/useExpensesScreenData.ts`

## Key concepts

**The split is component-level, not route-level.** `app/(tabs)/expenses.tsx` stays one thin route;
`ExpensesView.web.tsx` renders mobile below 1024 and `ExpensesDesktop` at or above it. Every
platform split in this repo is component-level, route-level resolution in expo-router is unverified
here, and one route file keeps `_layout.tsx` untouched.

**Three width regimes.** Below 1024 the mobile view renders byte-for-byte. From 1024 to 1439 the
facet rail collapses into a labelled dropdown. At 1440+ it is a persistent side panel —
`FACET_RAIL_MIN_WIDTH` is a separate threshold from the shell's 1024, because a side rail next to a
five-column table does not fit in that band.

**Expenses and income merge into one table**, with the mobile tab becoming a "kind" facet.

**The component is layout and wiring.** Filtering, the create dialog and hint slots live in the hooks
listed above. `ExpensesDesktop.tsx` still holds the state that ties the table to its overlays
(`selectedRow`, the categorize kind, move, the context menu) and the trim of the selection to what is
visible. `ExpensesDesktopDialogs.tsx` takes that resolved state plus close callbacks as props and mounts
`ExpenseDialog` (view/edit a row), `CreateDialog` (the add-expense/income dialog, hosting
`ExpenseCreateForm` / `IncomeCreateForm`), `CategorizeDialog`, and the bulk category and tag
pickers. (`ReceiptDialog` and `VoiceDialog` live in the same folder but are opened from the desktop
dashboard and the web first-run screen, not from here.) The
row context menu (`RowContextMenu.tsx`) and the facet rail (`FacetRail.tsx`) are their own files.
`AnalyticsDesktop.tsx` was split along the same lines into section components (ABA-501).

**Nothing draws a component in CI** (hooks are tested through a probe that renders nothing), so every
decision that can be numerically wrong lives in pure modules or hooks with unit tests, while layout, hover, focus traps and contrast across all accents
and both themes are verified by hand.

## Invariants

- **`TransactionRow` is memoized** ([ABA-1111](https://github.com/micode-ai/ai-budget-assistant/issues/1154)): hovering sets state in the table, and every row redrew for
  it. A handler or object passed to the row must keep its identity; `TransactionTable` reads the latest props from a ref.

**`facetValue` is the single place that encodes what a row has.** It is shared by `facetCounts`,
`countsForFacet` and the screen's own matcher, so a facet's count and the rows it produces cannot
drift. Income has its own `categoryId` and `accountId`; the one field it genuinely lacks is
`merchant` — an earlier version of this claim said income "carries neither a merchant nor an expense
category", and that false premise propagated into two predicates, a test name and a plan before it
was caught.

**A day's subtotal is expenses only.** Netting a salary against groceries reports neither.

**Selection is expenses-only**, and the header checkbox drives the additive `selectIds(ids)` —
**never `selectAll`**, which reads the hook's own store-derived list, a superset of whatever the
facet rail currently leaves visible, and would hand hidden rows to a bulk delete.

**The id list for shift-click is the table's own rendered order** (the groups `ledgerGroups` returns),
never the unfiltered store order.

**Sorting by amount drops the day groups (ABA-1069).** One flat list, date on each row: inside a day the
sort could not say what was biggest in the period. Order is by size in the base currency (no rate = the raw
number), and another member's private expense is last, so its place does not reveal the masked amount.
The phone uses the same comparator (`features/expenses/amountSort.ts`).

**Narrowing a facet under an active selection TRIMS it** to what is still visible. Leaving it
untouched would let a bulk action act on a row the user can no longer see; clearing it outright
would needlessly discard a selection the next click might restore.

**There is deliberately no account facet.** Every row already belongs to the one open account, so it
would offer exactly one always-checked option. The "Added by" column is a different thing — its i18n
key is literally `colAccount` but it renders `createdByUserName`.

**The dialog HOSTS the existing detail cards** and triggers save through a ref, exactly as the phone
screen does. It must never grow a second edit implementation — that is what stops the desktop layer
drifting from mobile about what an edit does. It hosts all four expense components in the same order
as the phone screen, because anything it omitted would be unreachable from desktop.

**The two handles are asymmetric on purpose** — the expense one returns a Promise, the income one
returns void — and neither should be widened, because the Save button awaits neither.

**List order inside a day is newest first (ABA-969).** `Expense.date` is a calendar day, so
`getFilteredExpenses`/`getFilteredIncomes` sort through `compareTransactionsNewestFirst`
(`features/expenses/transactionOrder.ts`): day desc, then `time` (HH:MM) when both rows have one, then
`createdAt` desc. Sorting on `date` alone left same-day rows in store order — oldest on top. Phone and
desktop read the same store getters.

## Known gaps

- The row context menu's actions and the map view are still inline in `ExpensesDesktop.tsx`. A new
  concern gets its own hook or file; a new overlay belongs in the dialogs file.
- Keyboard shortcuts on this screen are a fixed set; `Ctrl`/`Cmd`+`K` may lose to the browser's own
  binding, so `/` is the primary, always-reachable one.

## History

ABA-499 (the screen, and the four component moves out of `app/` that it required) · ABA-533
(keyboard shortcuts) · ABA-538 (the dialog split) · [ABA-1029](https://github.com/micode-ai/ai-budget-assistant/issues/1072)
(facet, create-dialog and hint state into hooks; top bar and bulk bar into components) ·
[ABA-1069](https://github.com/micode-ai/ai-budget-assistant/issues/1112) (amount sort across the period).
