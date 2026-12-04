/**
 * The Plan tab's routes. The third tab is Plan; today's budgets list lives one tap further at
 * All budgets. A link that means "the budgets list" uses `ALL_BUDGETS_ROUTE`; a link that means
 * "the tab" uses `PLAN_ROUTE`. The old `(tabs)/budgets` file only redirects here.
 */
export const PLAN_ROUTE = '/(tabs)/plan';
export const ALL_BUDGETS_ROUTE = '/budgets';
/** Opens the wishlist with its add form already open (read by `WishlistView`, passed to the phone layout). */
export const WISHLIST_ADD_ROUTE = '/wishlist?add=1';
