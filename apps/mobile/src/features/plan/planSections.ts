import type { FeatureEntry } from '@/features/catalog/featureRegistry';
import { ALL_BUDGETS_ROUTE, WISHLIST_ADD_ROUTE } from './planRoutes';

export type PlanSectionId = 'budgets' | 'goals' | 'debts' | 'subscriptions' | 'wishlist' | 'close-out';

const SECTION_ORDER: readonly PlanSectionId[] = ['budgets', 'goals', 'debts', 'subscriptions', 'wishlist', 'close-out'];

/** Which Plan section a registry entry feeds. Unlisted `plan` entries are tools. */
export const PLAN_SECTION_OF: Readonly<Record<string, PlanSectionId>> = {
  budgets: 'budgets',
  goals: 'goals',
  debts: 'debts',
  installments: 'debts',
  subscriptions: 'subscriptions',
  wishlist: 'wishlist',
  'close-out': 'close-out',
};

/**
 * Where each section's "+" and "See all" go. Debts' "+" opens a new lent debt, the route the
 * debts screen's add sheet uses (`AddDebtSheet`); close-out has nothing to create.
 */
export const PLAN_SECTION_ACTIONS: Readonly<Record<PlanSectionId, { add?: string; seeAll: string }>> = {
  budgets: { add: '/budget/new', seeAll: ALL_BUDGETS_ROUTE },
  goals: { add: '/goals/new', seeAll: '/goals' },
  debts: { add: '/expense/new?isDebt=true', seeAll: '/debts' },
  subscriptions: { add: '/subscriptions/new', seeAll: '/subscriptions' },
  wishlist: { add: WISHLIST_ADD_ROUTE, seeAll: '/wishlist' },
  'close-out': { seeAll: '/close-out' },
};

export function buildPlan(visible: FeatureEntry[]): { sections: PlanSectionId[]; tools: FeatureEntry[] } {
  const plan = visible.filter((e) => e.group === 'plan');
  const present = new Set<PlanSectionId>();
  const tools: FeatureEntry[] = [];
  for (const entry of plan) {
    const section = PLAN_SECTION_OF[entry.id];
    if (section) present.add(section);
    else tools.push(entry);
  }
  return { sections: SECTION_ORDER.filter((s) => present.has(s)), tools };
}

export type SectionState = 'loading' | 'error' | 'empty' | 'rows';

/** `error` wins only while nothing has loaded: a failed refetch keeps the rows on screen. */
export function sectionState(a: { loaded: boolean; error: boolean; count: number }): SectionState {
  if (!a.loaded) return a.error ? 'error' : 'loading';
  return a.count > 0 ? 'rows' : 'empty';
}

/**
 * A store's answer for the current account as the section sees it. A store is "failed" once its
 * load was attempted (or reported an error) and nothing is loading any more without it having
 * loaded — stores without an error flag (a swallowed web pull) would otherwise skeleton for ever.
 * A load whose runner step timed out (`timedOut`, only ever set after an attempt) is failed even
 * while the store still reports loading: a hung request never clears `isLoading`.
 */
export function storeOutcome(a: {
  loaded: boolean;
  loading: boolean;
  failed: boolean;
  attempted: boolean;
  timedOut?: boolean;
}): {
  loaded: boolean;
  error: boolean;
} {
  if (a.loaded) return { loaded: true, error: false };
  return { loaded: false, error: !!a.timedOut || (!a.loading && (a.failed || a.attempted)) };
}

export interface StoreAnswer {
  loaded: boolean;
  error: boolean;
  loading: boolean;
}

/**
 * The Debts & instalments section combines two stores. Instalments are online-only, so a failed
 * plans load must not hide debts already on screen — but with nothing to show it is a failure,
 * never "empty". `rowCount` counts unpaid debts plus active plans.
 */
export function debtsSectionState(a: { debts: StoreAnswer; plans: StoreAnswer; rowCount: number }): SectionState {
  const loaded = a.debts.loaded && (a.plans.loaded || (a.plans.error && a.rowCount > 0));
  const error = !loaded && (a.debts.error || a.plans.error) && !a.debts.loading && !a.plans.loading;
  return sectionState({ loaded, error, count: a.rowCount });
}
