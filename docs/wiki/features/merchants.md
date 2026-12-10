# Merchants

*Hub: [mobile-app](../mobile-app.md) · related: [merchant-category-rules](merchant-category-rules.md),
[analytics-tab-breakdowns](analytics-tab-breakdowns.md)*

## What this is

Where an expense was spent, as a plain free-text field — filled by receipt OCR, voice, bank-push
capture and imports, editable by hand, filterable, and cleaned up from a management screen that can
rename, merge and delete merchant names and suggests merges of obvious variants.

## Entry points

- `MerchantsSettings.tsx` keeps only the list, multi-select, rule list and suggestion banners. Its three sheets are `RenameMerchantModal`/`MergeMerchantsModal`/`ReapplyMerchantRuleModal` (same folder) over `useMerchantRename`/`useMerchantMerge`/`useMerchantRuleReapply` in `src/hooks/`; extend those, not the screen (ABA-818).
- Schema: `Expense.merchant String?` + `@@index([accountId, merchant])`; mobile SQLite
  `merchant TEXT`. Incomes have no merchant field.
- `apps/mobile/src/utils/merchant.ts` — `getDistinctMerchants`, `getMerchantCounts`,
  `resolveExistingMerchant`, `merchantFingerprint`, `suggestMerchantGroups`
- `apps/mobile/src/components/MerchantInput.tsx` — free text + autocomplete from
  `expenseStore.getDistinctMerchants()`
- `apps/mobile/app/settings/merchants.tsx` → `apps/mobile/src/components/settings/merchants/MerchantsSettings.tsx`
- `expenseStore.renameMerchant`, `expenseStore.mergeMerchants`; `bulkRenameMerchant` /
  `bulkMergeMerchants` in `apps/mobile/src/db/expenseRepository.ts`
- `apps/mobile/src/stores/merchantSuggestionStore.ts` — persisted dismissals (`resolveDismissed`)
- Filter UI: `apps/mobile/src/components/expenses/ExpenseFilterBar.tsx`,
  `apps/mobile/src/components/MerchantPickerSheet.tsx`, `useExpensesScreenData`

## Key concepts

**Encrypted like `description`.** `merchant` is in `ENCRYPTION_FIELDS.expense.tier1`
(`packages/shared-utils/src/constants/index.ts`), so push paths run it through `maybeEncrypt` and the
pull merge reads the decrypted value. Clearing it on edit sends `''`, treated as absent everywhere.

**Filtering is client-side only** — there is no `?merchant=` API parameter.
`ExpenseFilters.merchants: string[]` is a multi-select (default `[]`) matching any selected
merchant; the search box also matches merchant substrings. Category and merchant pills share one row
with the right-aligned `sumConverted` total (`src/utils/total.ts`); the income tab has the category
pill only.

**Capture reconciliation snaps, it never guesses.** Receipt OCR and voice pre-fill the merchant via
`resolveExistingMerchant(input, getDistinctMerchants())` — an exact case-insensitive, trimmed match
snaps to the existing canonical spelling — and show the editable `MerchantInput`. Voice stores its
merchant in `merchant`; older voice rows kept it in `notes` and were not migrated.

**Management.** The screen lists distinct merchants with counts. Rename-to-an-existing-name is a
merge; rename to `null` clears. Selection mode merges several into an editable canonical target.
Both write one account-scoped SQL `UPDATE` (marking rows `pending`), update memory, and call
`syncPendingExpenses()`, which re-encrypts on the push. The same screen also hosts the merchant
rule re-apply flow from [merchant-category-rules](merchant-category-rules.md).

**Grouping suggestions.** `merchantFingerprint` takes the first alphabetic token of at least four
characters that is not in `FINGERPRINT_STOPWORDS` (generic venue words, legal forms, Polish cities)
as a brand key; `suggestMerchantGroups` groups variants sharing a fingerprint (two or more members)
with a title-cased canonical name. Only the top three groups by spend are shown as banners, and a
dismissal persists per fingerprint (MMKV id `merchant-suggestions`). The same groups and dismissals
feed the merchant-variant context hint under the transactions merchant filter, and the merge and
re-apply sheets can be opened outside Settings through `MerchantActionsHost` — see
[context-hints](context-hints.md).

**Merchant page (ABA-958).** `/merchant/<encoded name>` (`app/merchant/[name].tsx` → `src/components/merchants/MerchantDetailView.tsx`) shows lifetime total, this year, average basket, visits, first/last purchase, a 12-month bar chart, the learned category rule, any monthly cap, and every purchase through `ExpenseListItem`. Figures come from the pure `features/merchants/merchantDetail.ts` over the in-memory expense store — decrypted, so tier-1 encryption and web (no SQLite) both work. Opened from the expense detail merchant, the Analytics merchant rows and a chevron on the settings list (the row tap itself stays rename). One component, two layouts: two columns at `isDesktopWeb`.

## Invariants

**The page groups with `merchantKey`** (trim + lowercase), the Analytics breakdown's key, so a donut slice and its page always cover the same rows; do not add a second grouping rule. Split receivables are excluded (`filterConsumption`) and amounts convert to the display currency.

**Every entry point that can sit inside a dialog closes it before navigating.** The expense detail's merchant link calls `onNavigateAway` (the desktop `ExpenseDialog` passes its `onClose`) before `router.push`, exactly as the group banner does; without it the dialog stayed open over the merchant page. The link is drawn as a link (primary colour, underline, chevron), since a plain value did not read as tappable.

**Dates on the page go through `formatDate`'s own defaults, never `dateStyle`.** Intl throws `Invalid option` when `dateStyle`/`timeStyle` is mixed with `year`/`month`/`day`; the first 1.56.0 web build crashed the whole page on open that way. `formatDate` now skips its defaults when a style is passed (`formatDateOptions.test.ts`), but an `as Intl.DateTimeFormatOptions` cast is what hid it from the type checker — do not reintroduce one.

**A scanned receipt's merchant goes through the chain dictionary** (`normalizeMerchantPL`, the one statement import uses) in `ReceiptFinalizerService`, so a printed legal entity ("<Brand> Polska S.A.") lands on the brand the user's other rows already carry. The device snap (`resolveExistingMerchant`) is exact-only by design, so without this a scan minted a second merchant and every merchant-keyed feature split — rules, the H15 move hint, the merchant page ([ABA-963](https://github.com/micode-ai/ai-budget-assistant/issues/1003)). A rule learned on the raw printed name still applies after the brand rule.

**The heuristic never auto-merges.** It only proposes; the user confirms each merge. Automatic
normalization exists only on the server's dictionary side.

**Every write affordance is `canEdit`-gated**, and merchants cannot be created by hand — they are
derived from expenses, so the screen has no `+` (see [reference-data-screens](reference-data-screens.md)).

## History

ABA-140 (the field, OCR/import population, filters) · ABA-141 (management screen, capture
reconciliation, voice writes `merchant`) · ABA-142 (one filter row, multi-select picker) · ABA-254
(multi-merge, grouping suggestions, persisted dismissals) · ABA-958 (merchant detail page).
