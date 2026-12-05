import { pullStampForAccount } from '@/features/dashboard/dataReadiness';
import { createPlanRunner } from './planRunner';

/**
 * Which planning stores the Plan tab still has to load for the current account.
 * Pure and import-free so `logoutAction` can call `resetPlanLoader` without pulling in stores.
 */
export type PlanStoreKey =
  | 'budgets'
  | 'goals'
  | 'debts'
  | 'installments'
  | 'subscriptions'
  | 'wishlist'
  | 'groups'
  | 'shopping'
  | 'purchaseRequests';

export const PLAN_STORE_ORDER: readonly PlanStoreKey[] = [
  'budgets',
  'goals',
  'debts',
  'installments',
  'subscriptions',
  'wishlist',
  'groups',
  'shopping',
  'purchaseRequests',
];

/**
 * Keys not yet loaded for `accountId` and not already attempted this session, in fixed order.
 * `loaded[key]` is the account that store last loaded successfully; `attempted` holds
 * `${accountId}:${key}`, so a failing load is not retried on every re-render.
 */
export function planLoadsDue(
  accountId: string,
  loaded: Record<PlanStoreKey, string | null>,
  attempted: ReadonlySet<string>,
): PlanStoreKey[] {
  return PLAN_STORE_ORDER.filter(
    (key) => loaded[key] !== accountId && !attempted.has(`${accountId}:${key}`),
  );
}

/**
 * Whether the budget store holds the CURRENT account's budgets. Web needs a successful pull
 * stamped by this account; native reads SQLite, so this account's local read landing is enough —
 * the server pull behind it has no timeout and must not hold the card on a skeleton (the home
 * budget card already shows the SQLite rows). A stamp or load by another account is no evidence.
 */
export function budgetsLoadedAccount(
  isWeb: boolean,
  accountId: string,
  budgets: {
    lastPullAt: number | null;
    lastPullAccountId: string | null;
    loadedAccountId: string | null;
    localLoadedAccountId: string | null;
  },
): string | null {
  if (isWeb) {
    return pullStampForAccount(budgets.lastPullAt, budgets.lastPullAccountId, accountId) !== null
      ? accountId
      : null;
  }
  return budgets.localLoadedAccountId === accountId || budgets.loadedAccountId === accountId
    ? accountId
    : null;
}

/**
 * Groups are not account-scoped: the store stamps the USER it loaded for. Loaded for this user
 * counts as loaded for whichever account is current, so an account switch does not reload them;
 * a load by another user (or none) is no evidence.
 */
export function groupsLoadedAccount(
  accountId: string,
  userId: string | null | undefined,
  loadedForUserId: string | null,
): string | null {
  return userId && loadedForUserId === userId ? accountId : null;
}

/** One bound for both a loader and a queued run waiting on its predecessor. */
export const PLAN_LOAD_TIMEOUT_MS = 20_000;

export const planRunner = createPlanRunner(PLAN_LOAD_TIMEOUT_MS);

/** Attempts made during the current visit to `attemptAccountId`; cleared on sign-out. */
const attemptedLoads = new Set<string>();
let attemptAccountId: string | null = null;

/**
 * Loads whose runner step hit `PLAN_LOAD_TIMEOUT_MS` during the current visit, as
 * `${accountId}:${key}`. A hung store keeps `isLoading` true for ever, so without this the
 * section would skeleton until a reload — desktop has no pull-to-refresh. Same lifetime as the
 * attempts (cleared on account change and sign-out), and cleared again on refresh and per key
 * when its load is re-attempted. Module state is not reactive: the screen subscribes.
 */
const timedOutLoads = new Set<string>();
let timeoutsVersion = 0;
const timeoutListeners = new Set<() => void>();

function notifyTimeouts(): void {
  timeoutsVersion++;
  timeoutListeners.forEach((listener) => listener());
}

export function subscribePlanTimeouts(listener: () => void): () => void {
  timeoutListeners.add(listener);
  return () => {
    timeoutListeners.delete(listener);
  };
}

export function getPlanTimeoutsVersion(): number {
  return timeoutsVersion;
}

/** Record that `key`'s load timed out; ignored unless `accountId` is the current visit. */
export function markPlanTimedOut(accountId: string, key: PlanStoreKey): void {
  if (attemptAccountId !== accountId) return;
  const id = `${accountId}:${key}`;
  if (timedOutLoads.has(id)) return;
  timedOutLoads.add(id);
  notifyTimeouts();
}

export function planTimedOut(accountId: string, key: PlanStoreKey): boolean {
  return attemptAccountId === accountId && timedOutLoads.has(`${accountId}:${key}`);
}

/** Clear one key's mark, or every mark of `accountId` (refresh). */
export function clearPlanTimeouts(accountId: string, key?: PlanStoreKey): void {
  let changed = false;
  for (const id of [...timedOutLoads]) {
    if (key ? id === `${accountId}:${key}` : id.startsWith(`${accountId}:`)) {
      timedOutLoads.delete(id);
      changed = true;
    }
  }
  if (changed) notifyTimeouts();
}

function clearAllTimeouts(): void {
  if (timedOutLoads.size === 0) return;
  timedOutLoads.clear();
  notifyTimeouts();
}

/**
 * Call before consulting the attempts for `accountId`. Attempts only guard against retry loops
 * within one visit to an account: coming back to A after B must retry whatever B's visit left
 * holding another account's data (or a stale-dropped load).
 */
export function claimPlanAttempts(accountId: string): Set<string> {
  if (attemptAccountId !== accountId) {
    attemptedLoads.clear();
    clearAllTimeouts();
    attemptAccountId = accountId;
  }
  return attemptedLoads;
}

/**
 * Whether `key` has been attempted during the current visit to `accountId`. A read, unlike
 * `claimPlanAttempts`: the screen uses it to tell "failed" from "not started yet".
 */
export function planAttempted(accountId: string, key: PlanStoreKey): boolean {
  return attemptAccountId === accountId && attemptedLoads.has(`${accountId}:${key}`);
}

export function resetPlanLoader(): void {
  attemptedLoads.clear();
  clearAllTimeouts();
  attemptAccountId = null;
  planRunner.reset();
}
