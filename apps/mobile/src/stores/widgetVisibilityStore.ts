import { MMKV } from 'react-native-mmkv';
import { createOrderedVisibilityStore } from './orderedVisibilityStore';
import { useFirstRunStore } from './firstRunStore';

export const WIDGET_KEYS = [
  // First so existing users get it at the top (insertMissingByPosition); on desktop it is a
  // rail widget, not a focus-column slot.
  'forYou',
  'familyFeed',
  'safeToSpend',
  // The two figures people open the app for, above the analytical cards (ABA-1128).
  'monthlyBudget',
  'incomeExpenses',
  'inflationShield',
  'financialHealth',
  'emergencyRunway',
  'gamification',
  'debts',
  'netProfit',
  'netCapital',
  'fatFinder',
  'calendar',
  'goals',
  'wallets',
] as const;

export type WidgetKey = (typeof WIDGET_KEYS)[number];

/** The default before ABA-1128. Frozen: a phone that was showing it keeps it. */
export const LEGACY_WIDGET_ORDER: readonly WidgetKey[] = [
  'forYou',
  'familyFeed',
  'safeToSpend',
  'inflationShield',
  'financialHealth',
  'emergencyRunway',
  'gamification',
  'monthlyBudget',
  'incomeExpenses',
  'debts',
  'netProfit',
  'netCapital',
  'fatFinder',
  'calendar',
  'goals',
  'wallets',
];

const MMKV_ID = 'widget-visibility';
const ORDER_KEY = 'widget-order';
const DEFAULT_VERSION_KEY = 'widget-order-default';

/**
 * The home screen of someone who never reordered it must not rearrange itself after an update, so
 * the old default is written down as their order. Decided once per install: a new user becomes an
 * "established" one within minutes and must keep the new default.
 */
export function keepOrderOfEstablishedUser(
  storage: Pick<MMKV, 'getString' | 'set'>,
  isEstablished: boolean,
): void {
  if (storage.getString(DEFAULT_VERSION_KEY)) return;
  storage.set(DEFAULT_VERSION_KEY, '2');
  if (isEstablished && !storage.getString(ORDER_KEY)) {
    storage.set(ORDER_KEY, JSON.stringify(LEGACY_WIDGET_ORDER));
  }
}

// Before the store below, which reads the order when it is created.
keepOrderOfEstablishedUser(new MMKV({ id: MMKV_ID }), useFirstRunStore.getState().seen);

const { useStore, resolveVisibility, resolveOrder } = createOrderedVisibilityStore(WIDGET_KEYS, {
  mmkvId: MMKV_ID,
  orderStorageKey: ORDER_KEY,
  // A new widget is inserted at its intended position (by WIDGET_KEYS order)
  // so a new high-priority widget (e.g. familyFeed at index 0) appears at
  // the top for existing users, not appended to the end. This differs from
  // quickActionStore, which appends — see orderedVisibilityStore.ts.
  insertMissingByPosition: true,
});

export { resolveVisibility, resolveOrder };
export const useWidgetVisibilityStore = useStore;
