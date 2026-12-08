# Category picker on expense and income forms

*Hub: [mobile-app](../mobile-app.md) · related: [reference-data-screens](reference-data-screens.md),
[category-system-keys](category-system-keys.md)*

## What this is

The category field of every expense and income form: one horizontal row of the account's most-used
categories plus an **All…** chip that opens a searchable, grouped sheet (with **New category** where
creating is allowed). It replaced six copied 31%-width chip grids that showed every category at once
and pushed the rest of the form off the screen (ABA-947). Phone and desktop web share it; no API.

## Entry points

- `apps/mobile/src/components/categories/CategoryPickerField.tsx` — the row + **All…** chip
- `apps/mobile/src/components/categories/CategoryPickerSheet.tsx` — full list: search, parent groups,
  bottom sheet on the phone, centred dialog at ≥1024
- `apps/mobile/src/features/categories/frequentCategories.ts` — pure `pickFrequentCategoryIds`,
  `filterCategoryTree`, `normalizeForSearch` (tested in `__tests__/frequentCategories.test.ts`)
- Used by: `ExpenseCreateForm`, `ExpenseDetailsCard`, `IncomeCreateForm`, `IncomeDetailsCard`,
  `VoiceExpenseView`, `app/income/voice.tsx`

## Key concepts

- **Row content.** `FREQUENT_ROW_SIZE` (8) categories ranked by how often they appear in the latest
  200 loaded transactions of the same type, ties by recency; padded with top-level categories in
  tree order when history is thin. Deleted and unknown ids never appear.
- **Selected chip.** Always visible: kept in its slot when already in the row (so a tap never
  reshuffles the row under the finger), otherwise prepended — e.g. a category picked through **All…**.
- **Search** is case- and diacritics-insensitive and keeps a parent when a child matches.
- **Props.** `clearable` (tapping the selected chip clears it, the old grid's behaviour) and
  `allowCreate` — the edit cards pass `false`, they never offered creation.
- i18n namespace `categoryPicker` (11 locales).

## Invariants

- One component for every form: a new expense/income form uses `CategoryPickerField`, never a new
  grid copy — the grids drifted apart six times.
- The row is computed from the stores' loaded transactions only; on web with little loaded history it
  falls back to tree order, which is correct, not a bug.
- `frequentCategories.ts` stays pure (no store imports) so the ranking is unit-tested.

## Known gaps

- Not checked against a real device screen yet at the time of ABA-947 (tests and typecheck only).

## History

- [ABA-947](https://github.com/micode-ai/ai-budget-assistant/issues/987) — first version; replaced the chip grids.
