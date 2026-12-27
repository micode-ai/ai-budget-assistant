# Category picker on expense and income forms

*Hub: [mobile-app](../mobile-app.md) · related: [reference-data-screens](reference-data-screens.md),
[category-system-keys](category-system-keys.md)*

## What this is

The category field of every expense and income form: the account's most-used
categories (two rows scrolling together on a phone, a wrapping block on desktop) plus an **All…** chip that opens a searchable, grouped sheet (with **New category** where
creating is allowed). It replaced six copied 31%-width chip grids that showed every category at once
and pushed the rest of the form off the screen (ABA-947). Phone and desktop web share it; no API.

## Entry points

- `apps/mobile/src/components/categories/CategoryPickerField.tsx` — the row + **All…** chip
- `apps/mobile/src/components/categories/CategoryPickerSheet.tsx` — full list: search, parent groups,
  bottom sheet on the phone, centred dialog at ≥1024
- `apps/mobile/src/features/categories/frequentCategories.ts` — pure `pickFrequentCategoryIds`,
  `withSelectedCategory`, `topUpRow`, `filterCategoryTree`, `normalizeForSearch` (tested in `__tests__/frequentCategories.test.ts`)
- Used by: `ExpenseCreateForm`, `ExpenseDetailsCard`, `IncomeCreateForm`, `IncomeDetailsCard`,
  `VoiceExpenseView`, `app/income/voice.tsx`

## Key concepts

- **Order.** **All…** first, then the ranked chips.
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

- **A chip's row on the phone comes from its place in the frozen ranking** (`splitPickerRows`, ABA-1056): the
  ranking alternates between the two rows, and a selected category from outside it joins the second one.
  Splitting the visible ids by index instead would move every chip to the other row on that prepend.

- **The row's order is frozen for the life of the mounted field (ABA-969).** It is ranked once, as
  soon as categories exist (an empty history freezes too — a new user's first save would otherwise
  re-rank), and afterwards only `withSelectedCategory` touches it: it may prepend a selected chip
  from outside the row or drop a dead id, never move a chip already there. Re-ranking on every store
  change crashed Android natively: the save adds the expense while the form is still mounted (the
  screen is popping), a young category's chip MOVED inside the horizontal ScrollView, and Fabric threw
  `The specified child already has a parent` from `ReactClippingViewManager.addView` — the JS error
  reporting never sees it, only Play Console Android vitals does. Do not reintroduce a store-driven
  reorder of keyed children in any horizontal chip row.

- **"All…" is the first chip, not the last (ABA-987).** The phone row is a horizontal ScrollView
  without an indicator; when the visible chips happen to end flush with the edge nothing shows that
  it scrolls, and a user read two chips as the whole category list and reported "no categories to
  assign" (server data was intact). The way to the full list must never sit off-screen.
- **A frozen row is topped up, never left to shrink (ABA-987).** The store can swap ids under a
  mounted form — the first pull of a session folds device-id twins into server rows and tombstones
  seeds ([category-id-resolution](category-id-resolution.md)). Dead ids are dropped and `topUpRow`
  APPENDS fresh-ranked ones; survivors keep their slots, so the ABA-969 rule still holds.

- One component for every form: a new expense/income form uses `CategoryPickerField`, never a new
  grid copy — the grids drifted apart six times.
- The row is computed from the stores' loaded transactions only; on web with little loaded history it
  falls back to tree order, which is correct, not a bug.
- `frequentCategories.ts` stays pure (no store imports) so the ranking is unit-tested.

## Known gaps

- Not checked against a real device screen yet at the time of ABA-947 (tests and typecheck only).

## History

- [ABA-1056](https://github.com/micode-ai/ai-budget-assistant/issues/1099) — two rows on the phone: one showed about two categories.
- [ABA-987](https://github.com/micode-ai/ai-budget-assistant/issues/1028) — All… first after a user missed the off-screen chips; frozen row refilled when its ids die.
- [ABA-969](https://github.com/micode-ai/ai-budget-assistant/issues/1010) — frozen row order after a native crash on saving into a just-created category.
- [ABA-947](https://github.com/micode-ai/ai-budget-assistant/issues/987) — first version; replaced the chip grids.
