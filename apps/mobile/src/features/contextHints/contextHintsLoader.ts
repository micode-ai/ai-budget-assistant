/**
 * The session cache behind `useContextHints` — `GET /insights/hints`, at most once per account AND
 * request (range + exclude list) per session (plus once more after `invalidateContextHints()`).
 * A new range for the same account (a month rollover or a financial-month anchor change in a long
 * session) asks again, hides the previous range's answer meanwhile, and drops a late answer for the
 * replaced range. Kept free of React so the account-stamp rules are unit-testable.
 *
 * Review Focus 1: a response is stored only under the account it is STAMPED with, and only when that
 * is the account it was asked for — a response for another account is dropped. Readers then look up
 * the CURRENT account only, so an A → B switch while A's request is in flight can never draw A's pairs
 * on B. A failed load stores nothing (the hint shows nothing) and is not retried this session.
 */
import { create } from 'zustand';
import type { ContextHintsResponse } from '@budget/shared-types';

export interface ContextHintsParams {
  /** `YYYY-MM-DD`, local calendar day (`toDateInputValue`). */
  from: string;
  to: string;
  /** `resolveExcludedAccounts(...)` — the all-accounts device exclusion list. */
  exclude: string[];
}

export type ContextHintsFetcher = (accountId: string, params: ContextHintsParams) => Promise<ContextHintsResponse>;

interface ContextHintsSessionState {
  byAccount: Record<string, ContextHintsResponse>;
  /**
   * Accounts whose load failed this session (not retried). Lets a caller that waits for the answer
   * ("For you", so it knows H2's suppression before it picks) stop waiting — a failure never blocks.
   */
  failedAccounts: Record<string, true>;
  /** Bumped by `invalidateContextHints`/`resetContextHintsSession`; hooks depend on it to refetch. */
  generation: number;
}

export const useContextHintsSession = create<ContextHintsSessionState>(() => ({
  byAccount: {},
  failedAccounts: {},
  generation: 0,
}));

/**
 * Requests asked this session (success, failure or in flight) — the once-per-session claim, keyed on
 * account + range + exclude list (`claimKey`).
 */
const claimed = new Set<string>();
/** The request key each account was last asked with: the only one whose answer may be stored. */
const latestKeyByAccount = new Map<string, string>();

/** The claim key: account, range and the exclude list (order-insensitive). */
export function claimKey(accountId: string, params: ContextHintsParams): string {
  return [accountId, params.from, params.to, [...params.exclude].sort().join(',')].join('|');
}

/**
 * Fill the fields an older API (or an answer cached before wave 2) does not send, so every reader
 * can rely on them: missing lists are `[]`, missing facts are `false` (= no hint).
 */
export function normalizeContextHints(res: ContextHintsResponse): ContextHintsResponse {
  const r = res as Partial<ContextHintsResponse> & Pick<ContextHintsResponse, 'accountId'>;
  return {
    ...res,
    similarCategories: r.similarCategories ?? [],
    otherAccountsActive: r.otherAccountsActive ?? false,
    recurringCandidates: r.recurringCandidates ?? [],
    unusedCategories: r.unusedCategories ?? [],
    mirrorPairs: r.mirrorPairs ?? [],
    currentAccountHasTransactions: r.currentAccountHasTransactions ?? false,
    otherAccountsHaveTransactions: r.otherAccountsHaveTransactions ?? false,
    otherAccountMerchants: r.otherAccountMerchants ?? [],
  };
}

/** The response for `accountId`, only if it is stamped with that account. */
export function selectContextHints(
  byAccount: Readonly<Record<string, ContextHintsResponse>>,
  accountId: string | null,
): ContextHintsResponse | null {
  if (!accountId) return null;
  const r = byAccount[accountId];
  return r && r.accountId === accountId ? r : null;
}

/** Whether the load for `accountId` is over: answered for it, or failed. */
export function contextHintsSettled(
  state: Pick<ContextHintsSessionState, 'byAccount' | 'failedAccounts'>,
  accountId: string | null,
): boolean {
  if (!accountId) return false;
  return selectContextHints(state.byAccount, accountId) !== null || state.failedAccounts[accountId] === true;
}

/**
 * Fetch hints for `accountId` unless this session already asked. Resolves when done; never throws.
 */
export async function loadContextHints(
  accountId: string,
  params: ContextHintsParams,
  fetcher: ContextHintsFetcher,
): Promise<void> {
  const key = claimKey(accountId, params);
  if (claimed.has(key)) return;
  claimed.add(key);
  const previousKey = latestKeyByAccount.get(accountId);
  latestKeyByAccount.set(accountId, key);
  if (previousKey !== undefined && previousKey !== key) {
    // A new range (or exclude list) for this account: the old answer no longer answers it.
    useContextHintsSession.setState((s) => {
      const byAccount = { ...s.byAccount };
      const failedAccounts = { ...s.failedAccounts };
      delete byAccount[accountId];
      delete failedAccounts[accountId];
      return { byAccount, failedAccounts };
    });
  }
  const generation = useContextHintsSession.getState().generation;
  // Invalidated (merge, sign-out), or superseded by a newer range for this account, while in flight.
  const stale = () =>
    useContextHintsSession.getState().generation !== generation || latestKeyByAccount.get(accountId) !== key;
  try {
    const res = await fetcher(accountId, params);
    // This answer is older than the data or than the asked range — drop it.
    if (stale()) return;
    if (!res || res.accountId !== accountId) {
      // Answered for another account (or empty): never store it, and treat it as a failed load so
      // a waiting caller ("For you") stops waiting — nothing re-asks on its own, since the hook's
      // effect deps do not change. The claim is released, so a later invalidate or dependency
      // change (range, account) may ask again.
      console.warn('[contextHints] response not stamped with the asked account; dropped');
      claimed.delete(key);
      useContextHintsSession.setState((s) => ({ failedAccounts: { ...s.failedAccounts, [accountId]: true } }));
      return;
    }
    const normalized = normalizeContextHints(res);
    useContextHintsSession.setState((s) => ({ byAccount: { ...s.byAccount, [accountId]: normalized } }));
  } catch (e) {
    // Offline or a server error: show nothing. Expected while offline, so never console.error.
    console.warn('[contextHints] load failed', e);
    if (stale()) return;
    useContextHintsSession.setState((s) => ({ failedAccounts: { ...s.failedAccounts, [accountId]: true } }));
  }
}

/** Forget every answer; the next render of a `useContextHints` caller refetches (after a merge). */
export function invalidateContextHints(): void {
  claimed.clear();
  latestKeyByAccount.clear();
  useContextHintsSession.setState((s) => ({ byAccount: {}, failedAccounts: {}, generation: s.generation + 1 }));
}

/**
 * Accounts H3 (`secondAccountFirst`) was already queued for this session — H3 is "once". Cleared on
 * sign-out only, never by `invalidateContextHints` (a merge must not re-arm it).
 */
export const secondAccountFirstQueued = new Set<string>();

/** Sign-out: same as invalidating — another user must never see this session's answers. */
export function resetContextHintsSession(): void {
  invalidateContextHints();
  secondAccountFirstQueued.clear();
}
