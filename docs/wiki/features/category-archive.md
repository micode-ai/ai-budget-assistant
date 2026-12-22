# Category archive

*Hub: [mobile-app](../mobile-app.md) · [api](../api.md) · related: [category-picker](category-picker.md),
[category-merge](category-merge.md), [category-system-keys](category-system-keys.md),
[category-hierarchy](category-hierarchy.md)*

## What this is

A third way out of a crowded category list, beside delete and merge: hide a category from every
place that chooses one, while records, budgets and analytics keep it. Settings → Categories.

## Entry points

- API: `apps/api/src/modules/categories/categories.service.ts` (`setArchived`, `unarchiveOnCreate`), spec `categories.archive.spec.ts`
- Schema: `Category.isArchived`, migration `apps/api/prisma/migrations/20261222000000_add_category_is_archived/`
- Pure helpers: `apps/mobile/src/features/categories/categoryArchive.ts` (`pickableCategories`, `archiveCascadeIds`)
- Store: `apps/mobile/src/stores/categoryStore.ts` (`setCategoryArchived`)
- UI: `apps/mobile/src/components/settings/categories/useCategoryArchive.ts`, `ArchivedCategories.tsx`

## Key concepts

- `POST /categories/:id/archive` and `/restore` answer the rows that changed. Online only: categories have no push queue.
- An archived row is live (`isDeleted=false`), so it keeps its name and system-key uniqueness slot.
- Archiving takes the subcategories along; restoring one also restores its parent.
- Creating a category whose name or key is archived restores it (settings, chat `create_category`, bots, receipt save).
- **Choosing** skips archived: client pickers, AI parse/categorize, receipt split, categorize suggestions (proposals restating an archived name are dropped), chat context names, merchant and product rules (server maps and the on-device merchant rule).
- **Showing and resolving** does not: analytics, filters, budget progress, existing records, id/name resolution, and imports from another budgeting app (Monefy, Wallet, Money Manager), where the names are the user's own.
- A category a bank or Wise import **guesses** from the merchant is a choice: if it is archived the row stays uncategorized (`preloadCategories`, `namesFromFile`).

## Invariants

- **A new picker or automatic chooser must skip archived rows**; `GET /categories` still returns them. Client: `pickableCategories`; server: `isArchived: false`.
- **Never filter the list used for labels** or for "has subcategories" checks: an archived child still blocks nesting its parent, on the server too.
- **A form keeps the archived category a record already has** (`pickableCategories(all, [currentId])`), otherwise saving silently changes or hides it.
- A rule editor that saves a whole set (children, pets, vehicles) matches against the full list, or an archived selection is dropped on save.
- `isArchived` changes only through archive/restore; `PATCH` ignores it, and an absent field never clears it on the device.

## Known gaps

- Bot and public API category lists include archived categories.
- The receipt deposit line still uses an archived deposit category.
- Active budgets and recurring payments do not block archiving (the confirm says they keep working).
- App builds older than this feature keep offering archived categories.

## History

[ABA-1002](https://github.com/micode-ai/ai-budget-assistant/issues/1045) — the feature.
