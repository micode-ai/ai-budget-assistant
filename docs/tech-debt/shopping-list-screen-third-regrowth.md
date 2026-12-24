---
id: shopping-list-screen-third-regrowth
title: 'Shopping list route file is 1,020 lines, up from 615 after the last split'
status: closed
priority: P2
module: 'apps/mobile'
created_at: 2026-12-24
orchestration_run: e4e1fccb-1bb0-486c-b37e-1687273970ae
---

# Shopping list route file is 1,020 lines, up from 615 after the last split

## What's wrong
`apps/mobile/app/shopping-list/index.tsx` is 1,020 lines. The previous split (`shopping-list-screen-regrowth.md`) left it at 615. The route now holds list switching, rename and delete handlers (about lines 205-275), template handlers (about 276-317), the add-product handlers (about 171-204), the row renderer `renderRow` (from line 318) and a `createStyles` block from line 711.

## Why it matters
The repo rule is that a route file stays thin. This one has been split twice and grown back both times, and every shopping feature (per-item price, price-tag scan, budget cap, leaflet matching) has landed in it.

## Proposed fix
- Extract `renderRow` and its styles into `src/components/shopping-list/ShoppingListRow.tsx`.
- Move the list and template handlers, with their modal state, into a `useShoppingListManagement` hook.
- Move the add-item and item-edit handlers into a second hook.
- Check the desktop twin and share the row component if it draws the same row.

## Files involved
- `apps/mobile/app/shopping-list/index.tsx`
- `apps/mobile/src/components/shopping-list/`
- `apps/mobile/src/hooks/`

## Resolution

ABA-1027 (2026-12-24). The route went from 1,020 lines to under 300. Added `useShoppingListManagement`
and `useShoppingListItems` under `src/hooks/`, and `ShoppingListHeader`, `ShoppingSuggestionStrips`,
`ShoppingTotalsCard`, `ShoppingListRow` and `ShoppingBottomBar` under `src/components/shopping-list/`.
There is no desktop twin to share the row with. A temporary render test showed the old and new screen
producing identical output in four states; typecheck, lint and the mobile tests pass.
