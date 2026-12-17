/**
 * Stable accessible-name id for the create/edit sheet's title, wired to the
 * desktop dialog's `aria-labelledby`. A fixed id is safe for the same reason
 * `ExpenseDialog.tsx`'s is: only one instance is ever mounted at a time.
 */
export const CATEGORY_SHEET_TITLE_ID = 'category-sheet-title';

export const PRESET_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#F7DC6F', '#82E0AA',
  '#D4A574', '#BB8FCE', '#F1948A', '#AED6F1',
];

/**
 * Emoji set for the icon picker. Emoji (not Ionicons names) on purpose: they
 * render identically on native + web + desktop with no font dependency, and
 * `CategoryIcon` already draws a stored emoji as-is. Covers the default
 * category names so an icon can always be found without typing.
 */
export const PRESET_ICONS = [
  '🍔', '🚗', '🛒', '🎮', '🏥', '💡',
  '📚', '✈️', '🥦', '☕', '🔁', '👕',
  '💅', '💰', '💻', '📈', '🎁', '🏠',
  '🍕', '⛽', '🎬', '💊', '🐾', '⚽',
];
