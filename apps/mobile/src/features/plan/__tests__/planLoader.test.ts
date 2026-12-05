import {
  planLoadsDue,
  resetPlanLoader,
  claimPlanAttempts,
  budgetsLoadedAccount,
  groupsLoadedAccount,
  markPlanTimedOut,
  planTimedOut,
  clearPlanTimeouts,
  subscribePlanTimeouts,
  getPlanTimeoutsVersion,
  type PlanStoreKey,
} from '../planLoader';

const none: Record<PlanStoreKey, string | null> = {
  budgets: null, goals: null, debts: null, installments: null, subscriptions: null, wishlist: null,
  groups: null, shopping: null, purchaseRequests: null,
};

describe('planLoadsDue', () => {
  it('everything is due on an empty state, in fixed order', () => {
    expect(planLoadsDue('a', none, new Set())).toEqual([
      'budgets', 'goals', 'debts', 'installments', 'subscriptions', 'wishlist',
      'groups', 'shopping', 'purchaseRequests',
    ]);
  });

  it('skips stores already loaded for this account', () => {
    expect(planLoadsDue('a', { ...none, goals: 'a', wishlist: 'a', shopping: 'a' }, new Set())).toEqual([
      'budgets', 'debts', 'installments', 'subscriptions', 'groups', 'purchaseRequests',
    ]);
  });

  it('a store loaded for another account is due', () => {
    expect(planLoadsDue('a', { ...none, goals: 'b' }, new Set())).toContain('goals');
  });

  it('skips attempts made this session for the same account only', () => {
    const due = planLoadsDue('a', none, new Set(['a:budgets', 'b:goals']));
    expect(due).not.toContain('budgets');
    expect(due).toContain('goals');
  });

  it('resetPlanLoader clears recorded attempts', () => {
    claimPlanAttempts('a').add('a:budgets');
    resetPlanLoader();
    expect(claimPlanAttempts('a').size).toBe(0);
  });

  it('A -> B -> A: returning to A retries what B left holding other data', () => {
    resetPlanLoader();
    claimPlanAttempts('a').add('a:goals');
    claimPlanAttempts('b').add('b:goals');
    const attempts = claimPlanAttempts('a');
    expect(planLoadsDue('a', { ...none, goals: 'b' }, attempts)).toContain('goals');
  });

  it('keeps attempts within one visit to the same account', () => {
    resetPlanLoader();
    claimPlanAttempts('a').add('a:goals');
    expect(planLoadsDue('a', none, claimPlanAttempts('a'))).not.toContain('goals');
  });
});

describe('groupsLoadedAccount', () => {
  // Catches: an account switch reloading groups, which are not account-scoped.
  it('groups loaded for this user count as loaded for any current account', () => {
    expect(groupsLoadedAccount('a', 'u1', 'u1')).toBe('a');
    expect(groupsLoadedAccount('b', 'u1', 'u1')).toBe('b');
    expect(planLoadsDue('b', { ...none, groups: groupsLoadedAccount('b', 'u1', 'u1') }, new Set())).not.toContain('groups');
  });

  // Catches: the previous user's groups read as this user's answer.
  it('a load for another user, none, or no signed-in user is not loaded', () => {
    expect(groupsLoadedAccount('a', 'u2', 'u1')).toBeNull();
    expect(groupsLoadedAccount('a', 'u1', null)).toBeNull();
    expect(groupsLoadedAccount('a', null, null)).toBeNull();
    expect(groupsLoadedAccount('a', undefined, 'u1')).toBeNull();
  });
});

describe('budgetsLoadedAccount', () => {
  const b = { lastPullAt: 5, lastPullAccountId: 'a', loadedAccountId: 'a', localLoadedAccountId: null as string | null };
  it('web needs a stamp from this account', () => {
    expect(budgetsLoadedAccount(true, 'a', b)).toBe('a');
    expect(budgetsLoadedAccount(true, 'b', b)).toBeNull();
    expect(budgetsLoadedAccount(true, 'a', { ...b, lastPullAt: null })).toBeNull();
  });
  it('native needs a completed load for this account', () => {
    expect(budgetsLoadedAccount(false, 'a', b)).toBe('a');
    expect(budgetsLoadedAccount(false, 'b', b)).toBeNull();
  });

  // Catches: native Budgets skeletoning on a stalled server pull while SQLite already answered.
  it('native counts a local read for this account as loaded', () => {
    const local = { lastPullAt: null, lastPullAccountId: null, loadedAccountId: null, localLoadedAccountId: 'a' };
    expect(budgetsLoadedAccount(false, 'a', local)).toBe('a');
    expect(budgetsLoadedAccount(false, 'b', local)).toBeNull();
  });
  // Catches: web reading the always-empty in-memory SQLite mock as an answer.
  it('web ignores the local read', () => {
    const local = { lastPullAt: null, lastPullAccountId: null, loadedAccountId: 'a', localLoadedAccountId: 'a' };
    expect(budgetsLoadedAccount(true, 'a', local)).toBeNull();
  });
});

describe('timed-out loads', () => {
  beforeEach(() => resetPlanLoader());

  // Catches: a hung load leaving the section a skeleton with no retry until reload.
  it('records a timed-out key for the current visit', () => {
    claimPlanAttempts('a');
    markPlanTimedOut('a', 'budgets');
    expect(planTimedOut('a', 'budgets')).toBe(true);
    expect(planTimedOut('a', 'goals')).toBe(false);
    expect(planTimedOut('b', 'budgets')).toBe(false);
  });

  // Catches: account B's timeout drawing a retry row on account A.
  it('ignores a mark for an account that is not the current visit', () => {
    claimPlanAttempts('b');
    markPlanTimedOut('a', 'budgets');
    claimPlanAttempts('a');
    expect(planTimedOut('a', 'budgets')).toBe(false);
  });

  // Catches: a stale timeout surviving an account switch.
  it('an account change clears the marks', () => {
    claimPlanAttempts('a');
    markPlanTimedOut('a', 'goals');
    claimPlanAttempts('b');
    claimPlanAttempts('a');
    expect(planTimedOut('a', 'goals')).toBe(false);
  });

  // Catches: retry rows staying up while the refresh reloads.
  it('clearPlanTimeouts clears one key or all, and reset clears everything', () => {
    claimPlanAttempts('a');
    markPlanTimedOut('a', 'goals');
    markPlanTimedOut('a', 'debts');
    clearPlanTimeouts('a', 'goals');
    expect(planTimedOut('a', 'goals')).toBe(false);
    expect(planTimedOut('a', 'debts')).toBe(true);
    clearPlanTimeouts('a');
    expect(planTimedOut('a', 'debts')).toBe(false);
    markPlanTimedOut('a', 'wishlist');
    resetPlanLoader();
    expect(planTimedOut('a', 'wishlist')).toBe(false);
  });

  // Catches: the screen never re-rendering when a timeout lands (module state is not reactive).
  it('notifies subscribers and bumps the version on change', () => {
    claimPlanAttempts('a');
    const listener = jest.fn();
    const unsubscribe = subscribePlanTimeouts(listener);
    const v0 = getPlanTimeoutsVersion();
    markPlanTimedOut('a', 'goals');
    expect(listener).toHaveBeenCalled();
    expect(getPlanTimeoutsVersion()).not.toBe(v0);
    unsubscribe();
    listener.mockClear();
    clearPlanTimeouts('a');
    expect(listener).not.toHaveBeenCalled();
  });
});
