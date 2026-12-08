import type { ContextHintsResponse, Expense, RecurringCandidate, UserSubscription } from '@budget/shared-types';
import {
  liveRecurringCandidates,
  recurringHintForExpense,
  subscriptionNewParams,
  parseSubscriptionCurrencyParam,
} from '../recurringHints';
import { EXPENSE_DETAIL_HINT_ORDER, pickExpenseDetailHint } from '../expenseDetailHint';

const netflix: RecurringCandidate = {
  merchant: 'Netflix',
  merchantKey: 'netflix',
  amount: 43,
  currencyCode: 'PLN',
  expenseIds: ['e1', 'e2', 'e3'],
};
const spotify: RecurringCandidate = {
  merchant: 'Spotify',
  merchantKey: 'spotify',
  amount: 19.99,
  currencyCode: 'PLN',
  expenseIds: ['s1', 's2', 's3'],
};

const answer = (over: Partial<ContextHintsResponse> = {}): ContextHintsResponse =>
  ({
    accountId: 'A',
    similarCategories: [],
    otherAccountsActive: false,
    recurringCandidates: [],
    unusedCategories: [],
    mirrorPairs: [],
    currentAccountHasTransactions: true,
    otherAccountsHaveTransactions: false,
    ...over,
  }) as ContextHintsResponse;

const sub = (over: Partial<UserSubscription> = {}): UserSubscription =>
  ({
    id: 'u1',
    accountId: 'A',
    name: 'Something',
    amount: 10,
    currencyCode: 'PLN',
    billingCycle: 'monthly',
    nextRenewalDate: '2026-12-20',
    categoryId: null,
    notes: null,
    detectedFrom: null,
    isActive: true,
    monthlyEquivalent: 10,
    daysUntilRenewal: 15,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    ...over,
  }) as UserSubscription;

const expense = (over: Partial<Expense> = {}): Expense =>
  ({ id: 'e3', accountId: 'A', amount: 43, currencyCode: 'PLN', merchant: 'Netflix', source: 'import', ...over }) as Expense;

describe('H9 recurring candidates', () => {
  it('drops a candidate whose merchant now has a tracked subscription', () => {
    expect(liveRecurringCandidates(answer({ recurringCandidates: [netflix] }), 'A', [sub({ name: ' Netflix ', isActive: true })])).toEqual([]);
  });

  it('an inactive tracked subscription does not hide the candidate', () => {
    expect(
      liveRecurringCandidates(answer({ recurringCandidates: [netflix] }), 'A', [sub({ name: 'Netflix', isActive: false })]),
    ).toEqual([netflix]);
  });

  it('reads only an answer stamped for the current account, and a missing field is no candidates', () => {
    expect(liveRecurringCandidates(answer({ recurringCandidates: [netflix] }), 'B', [])).toEqual([]);
    expect(liveRecurringCandidates(answer({ recurringCandidates: [netflix] }), null, [])).toEqual([]);
    expect(liveRecurringCandidates(null, 'A', [])).toEqual([]);
    const legacy = answer();
    delete (legacy as Partial<ContextHintsResponse>).recurringCandidates;
    expect(liveRecurringCandidates(legacy, 'A', [])).toEqual([]);
    expect(liveRecurringCandidates(answer({ recurringCandidates: [netflix, spotify] }), 'A', [sub({ name: 'spotify' })])).toEqual([netflix]);
  });

  it('matches the expense by merchant key and currency', () => {
    expect(recurringHintForExpense([spotify, netflix], expense())).toBe(netflix);
    expect(recurringHintForExpense([netflix], expense({ merchant: '  NETFLIX ' }))).toBe(netflix);
    expect(recurringHintForExpense([netflix], expense({ currencyCode: 'EUR' } as Partial<Expense>))).toBeNull();
    expect(recurringHintForExpense([netflix], expense({ merchant: undefined }))).toBeNull();
    expect(recurringHintForExpense([netflix], expense({ merchant: 'Netflix Store' }))).toBeNull();
  });

  it('prefills the charge currency, not the display currency', () => {
    expect(subscriptionNewParams({ ...netflix, amount: 43, currencyCode: 'EUR' })).toEqual({
      name: 'Netflix',
      amount: '43.00',
      detectedFrom: 'Netflix',
      currencyCode: 'EUR',
    });
  });

  it('the new-subscription screen accepts only a supported currency code', () => {
    expect(parseSubscriptionCurrencyParam('EUR')).toBe('EUR');
    expect(parseSubscriptionCurrencyParam('BRL')).toBe('BRL');
    expect(parseSubscriptionCurrencyParam('XYZ')).toBeNull();
    expect(parseSubscriptionCurrencyParam('eur')).toBeNull();
    expect(parseSubscriptionCurrencyParam(undefined)).toBeNull();
    expect(parseSubscriptionCurrencyParam(['EUR'] as unknown as string)).toBeNull();
  });
});

describe('expense detail arbiter', () => {
  it('the detail arbiter order is H7, H15, H8, H13, H9', () => {
    expect(EXPENSE_DETAIL_HINT_ORDER).toEqual(['moveTheRest', 'likelyOtherAccount', 'mirrorTransfer', 'splitReceipt', 'trackSubscription']);
    const pick = (present: Partial<Record<(typeof EXPENSE_DETAIL_HINT_ORDER)[number], boolean>>) =>
      pickExpenseDetailHint(EXPENSE_DETAIL_HINT_ORDER.map((id) => (present[id] ? id : null)));
    expect(pick({ moveTheRest: true, mirrorTransfer: true, splitReceipt: true, trackSubscription: true })).toBe('moveTheRest');
    expect(pick({ mirrorTransfer: true, splitReceipt: true, trackSubscription: true })).toBe('mirrorTransfer');
    expect(pick({ splitReceipt: true, trackSubscription: true })).toBe('splitReceipt');
    expect(pick({ trackSubscription: true })).toBe('trackSubscription');
  });
});
