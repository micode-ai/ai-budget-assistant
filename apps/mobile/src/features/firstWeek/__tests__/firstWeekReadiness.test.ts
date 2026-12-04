import {
  firstWeekProbesSettled,
  firstWeekWalletDone,
  firstWeekWindowEndedOn,
  keepAllSetHold,
  forYouAllowedByFirstWeek,
  type FirstWeekLoadState,
} from '../firstWeekReadiness';

const A = 'acc-a';
const B = 'acc-b';

const webAllFor = (id: string): FirstWeekLoadState => ({
  accountId: id,
  isWeb: true,
  transactionsHydratedFor: id,
  expensePullFor: id,
  incomePullFor: id,
  walletPullFor: id,
  walletLocalFor: id,
  budgetsLoadedFor: id,
  goalsLoadedFor: id,
});

const nativeAllFor = (id: string): FirstWeekLoadState => ({
  ...webAllFor(id),
  isWeb: false,
  expensePullFor: null,
  incomePullFor: null,
  walletPullFor: null,
});

describe('firstWeekProbesSettled', () => {
  it('settles every step probe once all loads answered for the current account (web)', () => {
    expect(firstWeekProbesSettled(webAllFor(A))).toEqual({
      expenses: true,
      receiptExpenses: true,
      incomes: true,
      walletBalances: true,
      budgets: true,
      goals: true,
    });
  });

  it('reads loads settled for account A as unsettled when the current account is B', () => {
    const s = firstWeekProbesSettled({ ...webAllFor(A), accountId: B });
    expect(Object.values(s).some(Boolean)).toBe(false);
    const n = firstWeekProbesSettled({ ...nativeAllFor(A), accountId: B });
    expect(Object.values(n).some(Boolean)).toBe(false);
  });

  it('settles nothing without a current account', () => {
    expect(Object.values(firstWeekProbesSettled({ ...webAllFor(A), accountId: null })).some(Boolean)).toBe(false);
  });

  it('on web settles expenses only with a pull stamp for the current account', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), expensePullFor: null }).expenses).toBe(false);
    expect(firstWeekProbesSettled({ ...webAllFor(A), expensePullFor: B }).expenses).toBe(false);
    expect(firstWeekProbesSettled({ ...webAllFor(A), expensePullFor: B }).receiptExpenses).toBe(false);
    expect(firstWeekProbesSettled({ ...webAllFor(A), incomePullFor: B }).incomes).toBe(false);
    // Hydrated alone is not enough on web: the local read there is an empty mock.
    expect(firstWeekProbesSettled({ ...webAllFor(A), expensePullFor: null }).receiptExpenses).toBe(false);
  });

  it('on web needs hydration for this account as well as the stamp', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), transactionsHydratedFor: B }).expenses).toBe(false);
  });

  it('on native settles transactions once hydrated for the account, with no pull stamp', () => {
    const s = firstWeekProbesSettled(nativeAllFor(A));
    expect(s.expenses).toBe(true);
    expect(s.receiptExpenses).toBe(true);
    expect(s.incomes).toBe(true);
    expect(firstWeekProbesSettled({ ...nativeAllFor(A), transactionsHydratedFor: null }).expenses).toBe(false);
  });

  it('on web keeps the wallet unsettled until the wallet pulled for the current account', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), walletPullFor: null }).walletBalances).toBe(false);
    expect(firstWeekProbesSettled(webAllFor(A)).walletBalances).toBe(true);
  });

  it('on web reads a wallet pulled for account A as unsettled when the current account is B', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(B), walletPullFor: A }).walletBalances).toBe(false);
  });

  it('on native settles the wallet once its local read landed for the current account', () => {
    expect(firstWeekProbesSettled(nativeAllFor(A)).walletBalances).toBe(true);
    // Transactions hydrated is not evidence about the wallet: after a switch its list was just emptied.
    expect(firstWeekProbesSettled({ ...nativeAllFor(A), walletLocalFor: null }).walletBalances).toBe(false);
    expect(firstWeekProbesSettled({ ...nativeAllFor(A), walletLocalFor: B }).walletBalances).toBe(false);
  });

  it('on web ignores the native local-read stamp', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), walletPullFor: null, walletLocalFor: A }).walletBalances).toBe(false);
  });

  it('settles budgets only when loaded for the current account', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), budgetsLoadedFor: null }).budgets).toBe(false);
    expect(firstWeekProbesSettled({ ...webAllFor(A), budgetsLoadedFor: B }).budgets).toBe(false);
  });

  it('settles goals only when goalsLoadedFor is the current account', () => {
    expect(firstWeekProbesSettled({ ...webAllFor(A), goalsLoadedFor: null }).goals).toBe(false);
    expect(firstWeekProbesSettled({ ...webAllFor(A), goalsLoadedFor: B }).goals).toBe(false);
    expect(firstWeekProbesSettled({ ...nativeAllFor(A), goalsLoadedFor: A }).goals).toBe(true);
  });
});

describe('firstWeekWalletDone', () => {
  const row = (over: Partial<{ accountId: string; initialAmount: number; isDeleted: boolean }>) => ({
    accountId: A,
    initialAmount: 0,
    isDeleted: false,
    ...over,
  });
  it('is false for the zero rows the server creates on its own after any transaction', () => {
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({}), row({})], adjustmentTotals: {} })).toBe(false);
  });
  it('is true once a live balance of this account has a non-zero starting amount', () => {
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({}), row({ initialAmount: 120 })], adjustmentTotals: {} })).toBe(true);
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({ initialAmount: -5 })], adjustmentTotals: {} })).toBe(true);
  });
  it('ignores a deleted row and a row of another account', () => {
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({ initialAmount: 50, isDeleted: true })], adjustmentTotals: {} })).toBe(false);
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({ initialAmount: 50, accountId: B })], adjustmentTotals: {} })).toBe(false);
  });
  it('is true when a balance was set through a true-up (non-zero adjustment total)', () => {
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [row({})], adjustmentTotals: { PLN: 0, EUR: 30 } })).toBe(true);
    expect(firstWeekWalletDone({ accountId: A, walletBalances: [], adjustmentTotals: { PLN: 0 } })).toBe(false);
  });
  it('is false without a current account', () => {
    expect(firstWeekWalletDone({ accountId: null, walletBalances: [row({ initialAmount: 5 })], adjustmentTotals: { PLN: 3 } })).toBe(false);
  });
});

describe('forYouAllowedByFirstWeek', () => {
  const today = '2026-12-05';
  it('is false while the card is visible', () => {
    expect(forYouAllowedByFirstWeek({ cardVisible: true, endedOn: null, today })).toBe(false);
    expect(forYouAllowedByFirstWeek({ cardVisible: true, endedOn: '2026-12-01', today })).toBe(false);
  });
  it('is false on the day the card ended', () => {
    expect(forYouAllowedByFirstWeek({ cardVisible: false, endedOn: today, today })).toBe(false);
  });
  it('is true from the day after the card ended', () => {
    expect(forYouAllowedByFirstWeek({ cardVisible: false, endedOn: '2026-12-04', today })).toBe(true);
  });
  it('is true when the card never showed and never ended', () => {
    expect(forYouAllowedByFirstWeek({ cardVisible: false, endedOn: null, today })).toBe(true);
  });
});

describe('firstWeekWindowEndedOn', () => {
  const created = new Date(2026, 10, 20, 10, 0); // local 20 Nov 2026, 10:00
  const open = { dismissed: false, endedOn: null };
  it('is null while the window runs', () => {
    expect(firstWeekWindowEndedOn(created, new Date(2026, 10, 27, 9, 59), open)).toBeNull();
  });
  it('is the local day the seven days ran out, not the day it is noticed', () => {
    expect(firstWeekWindowEndedOn(created, new Date(2026, 10, 27, 10, 0), open)).toBe('2026-11-27');
    expect(firstWeekWindowEndedOn(created, new Date(2026, 11, 5), open)).toBe('2026-11-27');
  });
  it('stamps nothing once dismissed or already ended', () => {
    expect(firstWeekWindowEndedOn(created, new Date(2026, 11, 5), { dismissed: true, endedOn: null })).toBeNull();
    expect(firstWeekWindowEndedOn(created, new Date(2026, 11, 5), { dismissed: false, endedOn: '2026-11-25' })).toBeNull();
  });
  it('stamps nothing without a readable registration date', () => {
    expect(firstWeekWindowEndedOn(null, new Date(2026, 11, 5), open)).toBeNull();
    expect(firstWeekWindowEndedOn('garbage', new Date(2026, 11, 5), open)).toBeNull();
  });
});

describe('keepAllSetHold', () => {
  const state = { kind: 'allSet' as const, steps: [] };
  const hold = { state, accountId: A, userId: 'u1' };
  const same = { accountId: A, userId: 'u1', canEdit: true };
  it('keeps the held line for the same user and account', () => {
    expect(keepAllSetHold(hold, same)).toBe(state);
  });
  it('holds nothing when nothing was held', () => {
    expect(keepAllSetHold(null, same)).toBeNull();
  });
  it('drops it on an account switch', () => {
    expect(keepAllSetHold(hold, { ...same, accountId: B })).toBeNull();
  });
  it('drops it when another user is signed in', () => {
    expect(keepAllSetHold(hold, { ...same, userId: 'u2' })).toBeNull();
    expect(keepAllSetHold(hold, { ...same, userId: null })).toBeNull();
  });
  it('drops it when the account can no longer be edited', () => {
    expect(keepAllSetHold(hold, { ...same, canEdit: false })).toBeNull();
  });
});
