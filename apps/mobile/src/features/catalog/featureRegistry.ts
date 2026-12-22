/**
 * The "All features" catalog: one entry per user-facing feature, grouped by the job it does.
 *
 * Rules (docs/superpowers/specs/2026-12-04-feature-catalog-design.md):
 * - `id` is permanent once shipped — the visit ledger and the i18n keys
 *   (`featureCatalog.items.<id>.title|description|keywords`) both key on it.
 * - `route` is a real app route, or `/help/<sectionId>` for a feature with no screen of its own.
 * - `visitRoutes` are expo-router route NAMES (`getCurrentRoute().name`, e.g. `installments/[id]`)
 *   that count as a visit. When present they REPLACE `route` for visit matching, so list the
 *   entry's own route name too if visiting it should count.
 * - `when` conditions hide the feature from tiles AND search (see `featureConditions.ts`).
 * - `since` is the date the feature's screen was added (only for features shipped on/after
 *   2026-06-01); it drives the "New" badge.
 * - Settings-only configuration is NOT a tile: the search finds it through the Settings source.
 *
 * Integrity (routes resolve, strings exist in all 11 locales) is pinned by
 * `__tests__/featureRegistry.test.ts`.
 */

import { ALL_BUDGETS_ROUTE } from '@/features/plan/planRoutes';

export const FEATURE_GROUPS = ['capture', 'plan', 'money', 'insights', 'prices', 'together'] as const;
export type FeatureGroup = (typeof FEATURE_GROUPS)[number];

/** A cheap local yes/no check that the feature already has data on this device/account. */
export type UsageProbe =
  | 'expenses'
  | 'receiptExpenses'
  | 'voiceExpenses'
  | 'incomes'
  | 'budgets'
  | 'goals'
  | 'debts'
  | 'installments'
  | 'trackedSubscriptions'
  | 'shoppingItems'
  | 'walletBalances'
  | 'groups'
  | 'multiCurrencyExpenses'
  | 'recurringExpenses';

/**
 * The probes whose stores fill only on their own screen, answered by a seed
 * (`featureUsageSeeding.ts`). Here rather than there so pure modules can read the list without
 * importing the stores.
 */
export type SeededProbe = Extract<UsageProbe, 'installments' | 'trackedSubscriptions' | 'shoppingItems' | 'groups'>;
export const SEEDED_PROBES: readonly SeededProbe[] = ['installments', 'trackedSubscriptions', 'shoppingItems', 'groups'];

export type FeatureCondition =
  | 'canEdit' // accountStore.canEdit()
  | 'sharedAccount' // current account type is not personal
  | 'investmentAccount'
  | 'multipleAccounts' // the user belongs to 2+ accounts
  | 'android' // native Android only
  | { flag: 'inboundMail' | 'publicApi' };

export interface FeatureEntry {
  id: string;
  group: FeatureGroup;
  /** Ionicons name. */
  icon: string;
  route: string;
  visitRoutes?: string[];
  usedWhen?: UsageProbe;
  tier?: 'pro';
  since?: string;
  when?: FeatureCondition[];
}

export const FEATURE_REGISTRY: readonly FeatureEntry[] = [
  // ── Capture ───────────────────────────────────────────────────────────────
  { id: 'add-expense', group: 'capture', icon: 'add-circle-outline', route: '/expense/new', usedWhen: 'expenses', when: ['canEdit'] },
  { id: 'scan-receipt', group: 'capture', icon: 'camera-outline', route: '/expense/receipt', usedWhen: 'receiptExpenses', when: ['canEdit'] },
  { id: 'voice-expense', group: 'capture', icon: 'mic-outline', route: '/expense/voice', usedWhen: 'voiceExpenses', when: ['canEdit'] },
  { id: 'add-income', group: 'capture', icon: 'cash-outline', route: '/income/new', usedWhen: 'incomes', when: ['canEdit'] },
  { id: 'voice-income', group: 'capture', icon: 'mic-circle-outline', route: '/income/voice', when: ['canEdit'] },
  { id: 'scan-invoice', group: 'capture', icon: 'document-text-outline', route: '/income/receipt', when: ['canEdit'] },
  { id: 'receipt-vault', group: 'capture', icon: 'albums-outline', route: '/receipts', since: '2026-11-30' },
  {
    id: 'bank-import',
    group: 'capture',
    icon: 'business-outline',
    route: '/settings/import',
    visitRoutes: ['settings/import/index', 'settings/import/preview', 'settings/import/mapper'],
    when: ['canEdit'],
  },
  { id: 'wise-import', group: 'capture', icon: 'swap-horizontal-outline', route: '/settings/wise-import', when: ['canEdit'] },
  {
    id: 'notification-capture',
    group: 'capture',
    icon: 'notifications-circle-outline',
    route: '/settings/auto-capture',
    since: '2026-06-28',
    when: ['canEdit', 'android'],
  },
  {
    id: 'email-receipts',
    group: 'capture',
    icon: 'mail-outline',
    route: '/settings/email-receipts',
    visitRoutes: ['settings/email-receipts', 'inbox/email-receipts', 'inbox/email-receipt'],
    since: '2026-10-08',
    when: ['canEdit', { flag: 'inboundMail' }],
  },
  { id: 'chat-bots', group: 'capture', icon: 'chatbubble-ellipses-outline', route: '/settings/bots', when: ['canEdit'] },

  // ── Plan ──────────────────────────────────────────────────────────────────
  {
    id: 'budgets',
    group: 'plan',
    icon: 'pie-chart-outline',
    route: ALL_BUDGETS_ROUTE,
    // `(tabs)/budgets` is the old tab, kept so visits through a persisted link still count.
    visitRoutes: ['budgets/index', '(tabs)/budgets', 'budget/[id]', 'budget/new'],
    usedWhen: 'budgets',
  },
  { id: 'goals', group: 'plan', icon: 'flag-outline', route: '/goals', visitRoutes: ['goals/index', 'goals/[id]', 'goals/new'], usedWhen: 'goals' },
  { id: 'debts', group: 'plan', icon: 'people-outline', route: '/debts', usedWhen: 'debts' },
  {
    // Instalment plans live on the debts screen; their own screens also count as a visit.
    id: 'installments',
    group: 'plan',
    icon: 'card-outline',
    route: '/debts',
    visitRoutes: ['installments/[id]', 'installments/new'],
    usedWhen: 'installments',
    since: '2026-12-03',
  },
  {
    id: 'subscriptions',
    group: 'plan',
    icon: 'repeat-outline',
    route: '/subscriptions',
    visitRoutes: ['subscriptions/index', 'subscriptions/[id]', 'subscriptions/new'],
    usedWhen: 'trackedSubscriptions',
    since: '2026-06-06',
  },
  {
    id: 'loans',
    group: 'plan',
    icon: 'home-outline',
    route: '/loans',
    visitRoutes: ['loans/index', 'loans/new', 'loans/[id]'],
    since: '2026-12-22',
  },
  {
    id: 'insurance',
    group: 'plan',
    icon: 'umbrella-outline',
    route: '/insurance',
    visitRoutes: ['insurance/index'],
    since: '2026-12-22',
  },
  { id: 'wishlist', group: 'plan', icon: 'heart-outline', route: '/wishlist', since: '2026-12-03' },
  { id: 'close-out', group: 'plan', icon: 'checkbox-outline', route: '/close-out', since: '2026-12-01' },
  { id: 'scenario-simulator', group: 'plan', icon: 'flask-outline', route: '/scenario-simulator' },
  { id: 'spending-calendar', group: 'plan', icon: 'calendar-outline', route: '/calendar' },
  { id: 'utilities', group: 'plan', icon: 'flash-outline', route: '/utilities', since: '2026-11-26' },
  { id: 'safe-to-spend', group: 'plan', icon: 'shield-checkmark-outline', route: '/help/32-safe-to-spend' },

  // ── Money ─────────────────────────────────────────────────────────────────
  { id: 'wallet', group: 'money', icon: 'wallet-outline', route: '/wallet', visitRoutes: ['wallet/index', 'wallet/set-balance'], usedWhen: 'walletBalances' },
  {
    id: 'currency-exchange',
    group: 'money',
    icon: 'swap-horizontal-outline',
    route: '/wallet/exchange',
    visitRoutes: ['wallet/exchange/index', 'wallet/exchange/[id]', 'wallet/exchanges'],
    when: ['canEdit'],
  },
  {
    id: 'account-transfers',
    group: 'money',
    icon: 'arrow-redo-outline',
    route: '/wallet/transfers',
    visitRoutes: ['wallet/transfers', 'wallet/transfer', 'wallet/[id]'],
    when: ['canEdit'],
  },
  { id: 'converter', group: 'money', icon: 'calculator-outline', route: '/converter' },
  { id: 'rate-alerts', group: 'money', icon: 'trending-up-outline', route: '/wallet/rate-alerts', since: '2026-09-03' },
  { id: 'net-worth', group: 'money', icon: 'stats-chart-outline', route: '/net-worth', since: '2026-11-16' },
  {
    id: 'investments',
    group: 'money',
    icon: 'trending-up-outline',
    route: '/investment',
    visitRoutes: ['investment/index', 'investment/[holdingId]', 'investment/analytics', 'investment/search', 'investment/transaction'],
    when: ['investmentAccount'],
  },
  { id: 'accounts', group: 'money', icon: 'folder-open-outline', route: '/account/list', visitRoutes: ['account/list', 'account/create'] },
  {
    id: 'all-accounts',
    group: 'money',
    icon: 'layers-outline',
    route: '/all-accounts',
    visitRoutes: ['all-accounts/index', 'all-accounts/group/[id]'],
    since: '2026-11-23',
    when: ['multipleAccounts'],
  },

  // ── Insights ──────────────────────────────────────────────────────────────
  { id: 'analytics', group: 'insights', icon: 'bar-chart-outline', route: '/(tabs)/analytics', visitRoutes: ['(tabs)/analytics', 'analytics/drill-down'] },
  { id: 'ai-chat', group: 'insights', icon: 'chatbubbles-outline', route: '/(tabs)/chat' },
  { id: 'spending-story', group: 'insights', icon: 'book-outline', route: '/story', tier: 'pro' },
  { id: 'fat-finder', group: 'insights', icon: 'search-outline', route: '/fat-finder', tier: 'pro' },
  { id: 'wrapped', group: 'insights', icon: 'gift-outline', route: '/wrapped', since: '2026-07-11' },
  {
    id: 'real-salary',
    group: 'insights',
    icon: 'briefcase-outline',
    route: '/real-salary',
    visitRoutes: ['real-salary/index', 'real-salary/setup', 'real-salary/settings'],
    since: '2026-09-27',
  },
  { id: 'reports', group: 'insights', icon: 'download-outline', route: '/reports' },
  { id: 'alerts', group: 'insights', icon: 'alert-circle-outline', route: '/alerts', visitRoutes: ['alerts/index', 'alerts/muted'], since: '2026-06-11' },
  { id: 'achievements', group: 'insights', icon: 'trophy-outline', route: '/achievements' },
  // The score is a home widget; there is no screen or help article of its own.
  { id: 'health-score', group: 'insights', icon: 'pulse-outline', route: '/' },

  // ── Prices ────────────────────────────────────────────────────────────────
  { id: 'inflation-index', group: 'prices', icon: 'trending-up-outline', route: '/help/36-personal-inflation-index' },
  { id: 'inflation-shield', group: 'prices', icon: 'shield-half-outline', route: '/inflation-shield', since: '2026-07-16' },
  { id: 'price-history', group: 'prices', icon: 'pricetags-outline', route: '/settings/products', since: '2026-07-02' },
  { id: 'community-prices', group: 'prices', icon: 'map-outline', route: '/price-history/community', since: '2026-07-11' },
  { id: 'receipt-price-check', group: 'prices', icon: 'pricetag-outline', route: '/help/41-receipt-price-check' },
  {
    id: 'shopping-list',
    group: 'prices',
    icon: 'cart-outline',
    route: '/shopping-list',
    visitRoutes: ['shopping-list/index', 'shopping-list/map'],
    usedWhen: 'shoppingItems',
    since: '2026-07-08',
  },
  { id: 'basket-compare', group: 'prices', icon: 'basket-outline', route: '/shopping-list/compare', tier: 'pro', since: '2026-07-08' },
  { id: 'leaflets', group: 'prices', icon: 'newspaper-outline', route: '/leaflets', since: '2026-11-11' },

  // ── Together ──────────────────────────────────────────────────────────────
  {
    id: 'shared-groups',
    group: 'together',
    icon: 'people-circle-outline',
    route: '/groups',
    visitRoutes: ['groups/index', 'groups/[id]/index', 'groups/new', 'groups/join'],
    usedWhen: 'groups',
    since: '2026-10-08',
  },
  {
    // No list screen of its own (a split starts from an expense); the split screen counts too.
    id: 'receipt-split',
    group: 'together',
    icon: 'git-branch-outline',
    route: '/help/42-receipt-split',
    visitRoutes: ['help/42-receipt-split', 'expense/split'],
  },
  { id: 'trip-accounts', group: 'together', icon: 'airplane-outline', route: '/trip/new', visitRoutes: ['trip/new', 'trip/[id]/settle-up'] },
  { id: 'family-feed', group: 'together', icon: 'newspaper-outline', route: '/family-feed', since: '2026-06-30', when: ['sharedAccount'] },
  {
    id: 'purchase-requests',
    group: 'together',
    icon: 'hand-left-outline',
    route: '/purchase-requests',
    visitRoutes: ['purchase-requests/index', 'purchase-requests/[id]', 'purchase-requests/new'],
    since: '2026-06-30',
    when: ['sharedAccount'],
  },
  {
    // The invite screen needs the account id, and only the owner may invite: the tile opens the
    // CURRENT account's detail screen (members section). Resolve with `featureHref`.
    id: 'invite-members',
    group: 'together',
    icon: 'person-add-outline',
    route: '/account/[id]',
    visitRoutes: ['account/[id]', 'account/invite'],
    when: ['canEdit'],
  },
  { id: 'children-costs', group: 'together', icon: 'happy-outline', route: '/children', visitRoutes: ['children/index', 'children/[id]'], since: '2026-11-12' },
  { id: 'pet-costs', group: 'together', icon: 'paw-outline', route: '/settings/pets', visitRoutes: ['settings/pets', 'pets/[id]'], since: '2026-11-19' },
  {
    id: 'vehicle-costs',
    group: 'together',
    icon: 'car-outline',
    route: '/settings/vehicles',
    visitRoutes: ['settings/vehicles', 'vehicles/[id]'],
    since: '2026-11-16',
  },
  { id: 'referral', group: 'together', icon: 'gift-outline', route: '/referral' },
];

/**
 * The href a tile pushes. A route containing the `[id]` segment means "the current account":
 * it is filled with `currentAccountId` (an entry with such a route is not openable without one).
 */
export function featureHref(entry: FeatureEntry, currentAccountId: string | null): string | null {
  if (!entry.route.includes('[id]')) return entry.route;
  if (!currentAccountId) return null;
  return entry.route.replace('[id]', encodeURIComponent(currentAccountId));
}

export const featureTitleKey = (id: string) => `featureCatalog.items.${id}.title`;
export const featureDescriptionKey = (id: string) => `featureCatalog.items.${id}.description`;
export const featureKeywordsKey = (id: string) => `featureCatalog.items.${id}.keywords`;
export const featureGroupKey = (group: FeatureGroup) => `featureCatalog.groups.${group}`;
