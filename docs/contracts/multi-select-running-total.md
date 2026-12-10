# Contract — selection total (multi-select-running-total)

## `apps/mobile/src/features/expenses/selectionTotal.ts` (pure)
```ts
summariseSelection(expenses: Expense[], selectedIds: Set<string>, baseCurrency: string,
                   rates: Record<string, number>): SelectionTotal
SelectionTotal = { count: number; spent: number; approximate: boolean }
```
- Only rows whose `id` is in `selectedIds` count; `count` is the number of selected rows found.
- Rows with `isSplitReceivable` add nothing to `spent` (still counted in `count`). `isDebt` rows are summed.
- Same currency as `baseCurrency`: added as is. Other currency: converted with `rates` (relative to the rate base); if either rate is missing/0 the row is NOT added raw — it is skipped and `approximate = true`.
- Any converted row (currency differs) sets `approximate = true`.
- `formatSelectionTotal(total, baseCurrency)` -> `"≈ 142.50 zł"` / `"142.50 zł"` via `formatCurrency`; `copyText` is the plain number string without the `≈`.

## `components/expenses/SelectionTotalChip.tsx`
Props: `total: SelectionTotal`, `baseCurrency`. Renders the figure; press copies it with `expo-clipboard` and shows `expenses.bulkTotalCopied` for 2 s. Renders nothing when `spent === 0 && !approximate`.

## Wiring
Phone header and desktop `BulkActionBar` label sit next to the count. Both compute with `useMemo` from the screen's expense list, store `rates` and `baseCurrency`. No API, no migration.
