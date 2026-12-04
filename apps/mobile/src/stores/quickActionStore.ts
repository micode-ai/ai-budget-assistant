import { createOrderedVisibilityStore } from './orderedVisibilityStore';

export const QUICK_ACTION_KEYS = [
  'add_expense',
  'scan_receipt',
  'voice_expense',
  'voice_income',
  'scan_invoice',
  'exchange',
  'converter',
  'transfers',
  'subscriptions',
  'shopping_hub',
  'groups',
  'receipts',
  // The "All features" catalog. Keep it LAST: missing keys are appended, so an existing user's
  // stored order gains it at the end too, and new users see it last by construction.
  'all_features',
] as const;

export type QuickActionKey = (typeof QUICK_ACTION_KEYS)[number];

// Per-key default visibility. Income-capture actions ship hidden.
export const DEFAULT_VISIBILITY: Record<QuickActionKey, boolean> = {
  add_expense: true,
  scan_receipt: true,
  voice_expense: true,
  voice_income: false,
  scan_invoice: false,
  exchange: true,
  converter: true,
  transfers: true,
  subscriptions: true,
  shopping_hub: true,
  groups: true,
  // The receipt vault (ABA-871) — reachable from the Transactions header; the
  // home shortcut is opt-in so the strip does not grow for everyone.
  receipts: false,
  // Visible by default for new AND existing users: a missing stored key falls back to this.
  all_features: true,
};

const { useStore, resolveVisibility, resolveOrder } = createOrderedVisibilityStore(QUICK_ACTION_KEYS, {
  mmkvId: 'quick-actions',
  orderStorageKey: 'quick-action-order',
  visibilityKeyPrefix: 'vis:',
  defaultVisibility: DEFAULT_VISIBILITY,
  // Missing keys are appended, not inserted by position — see
  // orderedVisibilityStore.ts's doc comment for why this differs from
  // widgetVisibilityStore.
  insertMissingByPosition: false,
});

export { resolveVisibility, resolveOrder };
export const useQuickActionStore = useStore;
