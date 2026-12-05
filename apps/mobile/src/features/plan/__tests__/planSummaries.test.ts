import type {
  DebtSummary, GroupSummary, InstallmentPlan, PurchaseRequest, SavingsGoal, ShoppingList, ShoppingListItem, UserSubscription, WishlistItem,
} from '@budget/shared-types';
import {
  debtDueDay, budgetsClosestToLimit, activeGoals, debtOverview, nextRenewals, wishlistPreview, closeOutEmphasised,
  shoppingRows, planShoppingList, purchaseRequestRows, groupRows, planSectionAttention, hasPendingPurchaseRequests,
} from '../planSummaries';

const identity = (a: number) => a;
const today = new Date(2026, 11, 4); // 2026-12-04 local

describe('debtDueDay', () => {
  it('server UTC midnight keeps its calendar day', () => {
    expect(debtDueDay(new Date('2026-12-04T00:00:00.000Z'))).toBe('2026-12-04');
  });
  it('a local-midnight picker value keeps its calendar day', () => {
    expect(debtDueDay(new Date(2026, 11, 4))).toBe('2026-12-04');
  });
  it('a local mid-day picker value keeps its calendar day', () => {
    expect(debtDueDay(new Date(2026, 11, 4, 15, 30))).toBe('2026-12-04');
  });
});

describe('budgetsClosestToLimit', () => {
  it('sorts by ratio desc, zero limit last, ties by id, capped at n', () => {
    const items = [
      { id: 'z', spent: 10, limit: 0 },
      { id: 'b', spent: 50, limit: 100 },
      { id: 'a', spent: 50, limit: 100 },
      { id: 'over', spent: 140, limit: 100 },
      { id: 'low', spent: 1, limit: 100 },
    ];
    expect(budgetsClosestToLimit(items).map((i) => i.id)).toEqual(['over', 'a', 'b']);
    expect(budgetsClosestToLimit(items, 5).map((i) => i.id)).toEqual(['over', 'a', 'b', 'low', 'z']);
  });
});

describe('activeGoals', () => {
  const g = (id: string, cur: number, target: number, status = 'active') =>
    ({ id, currentAmount: cur, targetAmount: target, status }) as unknown as SavingsGoal;
  it('keeps active goals, highest progress first', () => {
    const out = activeGoals([g('a', 10, 100), g('b', 90, 100), g('c', 99, 100, 'completed'), g('d', 50, 100)]);
    expect(out.map((x) => x.id)).toEqual(['b', 'd', 'a']);
  });
  it('breaks equal progress by id', () => {
    expect(activeGoals([g('b', 50, 100), g('a', 50, 100)]).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('debtOverview', () => {
  const d = (id: string, remaining: number, status: string, dueDate?: Date) =>
    ({ id, remainingAmount: remaining, status, dueDate, currencyCode: 'USD' }) as unknown as DebtSummary;
  const plan = (id: string, nextDueDate: string | null, status = 'active') =>
    ({ id, nextDueDate, status }) as unknown as InstallmentPlan;

  it('ignores paid debts and ones without a due date for next; instalment can win', () => {
    const lent = [d('l1', 100, 'active', new Date(Date.UTC(2026, 11, 20))), d('l2', 0, 'paid', new Date(Date.UTC(2026, 11, 5)))];
    const borrowed = [d('b1', 30, 'active')];
    const plans = [plan('p1', '2026-12-10'), plan('p2', '2026-12-06', 'completed')];
    const o = debtOverview(lent, borrowed, plans, today, identity);
    expect(o.owedToYou).toBe(100);
    expect(o.youOwe).toBe(30);
    expect(o.next).toEqual({ kind: 'installment', id: 'p1', date: '2026-12-10', overdue: false });
  });

  it('a debt due earlier than the instalment wins; due today is not overdue', () => {
    const lent = [d('l1', 10, 'active', new Date(Date.UTC(2026, 11, 4)))];
    const o = debtOverview(lent, [], [plan('p1', '2026-12-10')], today, identity);
    expect(o.next).toEqual({ kind: 'debt', id: 'l1', date: '2026-12-04', overdue: false });
  });

  it('an overdue debt beats a future instalment; a repaid overdue debt is excluded', () => {
    const lent = [d('old', 10, 'overdue', new Date(Date.UTC(2026, 10, 1))), d('paid', 0, 'paid', new Date(Date.UTC(2026, 9, 1)))];
    const o = debtOverview(lent, [], [plan('p1', '2026-12-10')], today, identity);
    expect(o.next).toEqual({ kind: 'debt', id: 'old', date: '2026-11-01', overdue: true });
  });

  it('a UTC-midnight due date is the same calendar day, not overdue on it, in any timezone', () => {
    const lent = [d('l1', 10, 'active', new Date('2026-12-04T00:00:00.000Z'))];
    const o = debtOverview(lent, [], [], today, identity);
    expect(o.next).toEqual({ kind: 'debt', id: 'l1', date: '2026-12-04', overdue: false });
  });

  it('an overdue active instalment is reported as overdue', () => {
    const o = debtOverview([], [], [plan('p1', '2026-11-20')], today, identity);
    expect(o.next).toEqual({ kind: 'installment', id: 'p1', date: '2026-11-20', overdue: true });
  });

  it('applies the converter and returns null next when nothing is due', () => {
    const o = debtOverview([d('l', 10, 'active')], [], [], today, (a) => a * 2);
    expect(o.owedToYou).toBe(20);
    expect(o.next).toBeNull();
  });
});

describe('nextRenewals', () => {
  const s = (id: string, nextRenewalDate: string, isActive = true) =>
    ({ id, nextRenewalDate, isActive }) as unknown as UserSubscription;
  it('drops past and inactive, ascending, today included', () => {
    const out = nextRenewals([s('c', '2026-12-20'), s('past', '2026-12-03'), s('a', '2026-12-04'), s('off', '2026-12-05', false), s('b', '2026-12-10')], today);
    expect(out.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('wishlistPreview', () => {
  const w = (id: string, status: string, remindAt: string) => ({ id, status, remindAt }) as unknown as WishlistItem;
  it('keeps waiting/ready, soonest first, capped at 2', () => {
    const out = wishlistPreview([w('x', 'DROPPED', '2026-12-01T00:00:00Z'), w('y', 'BOUGHT', '2026-12-02T00:00:00Z'), w('b', 'WAITING', '2026-12-09T00:00:00Z'), w('a', 'READY', '2026-12-05T00:00:00Z'), w('c', 'WAITING', '2026-12-20T00:00:00Z')]);
    expect(out.map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('closeOutEmphasised', () => {
  it('true on the last day of the month, false the day after (calendar month)', () => {
    expect(closeOutEmphasised(new Date(2026, 11, 31), 1)).toBe(true);
    expect(closeOutEmphasised(new Date(2027, 0, 1), 1)).toBe(false);
  });
});

describe('shoppingRows', () => {
  const item = (id: string, isChecked: boolean): ShoppingListItem =>
    ({ id, rawLabel: `label-${id}`, canonicalName: null, isChecked } as unknown as ShoppingListItem);

  // Catches: bought items shown as still to buy, or the list overflowing the section.
  it('skips checked items, keeps list order and caps at 3', () => {
    const rows = shoppingRows([item('a', true), item('b', false), item('c', false), item('d', true), item('e', false), item('f', false)]);
    expect(rows).toEqual([
      { id: 'b', name: 'label-b' },
      { id: 'c', name: 'label-c' },
      { id: 'e', name: 'label-e' },
    ]);
  });

  it('nothing unchecked -> no rows', () => {
    expect(shoppingRows([item('a', true)])).toEqual([]);
  });
});

describe('planShoppingList', () => {
  const list = (id: string, isDefault = false): ShoppingList =>
    ({ id, isDefault, items: [{ id: `${id}-1`, rawLabel: 'milk', canonicalName: null, isChecked: false }] } as unknown as ShoppingList);

  // Catches: Plan saying "empty" over B's non-empty list while the device-wide pointer still names A's list.
  it('stale active list from another account -> falls back to the default list of this account', () => {
    const lists = [list('b1'), list('b2', true)];
    const resolved = planShoppingList(lists, 'a-list');
    expect(resolved?.id).toBe('b2');
    expect(shoppingRows(resolved?.items ?? [])).toEqual([{ id: 'b2-1', name: 'milk' }]);
  });

  it('no default -> first list; no pointer at all -> same fallback', () => {
    expect(planShoppingList([list('b1'), list('b2')], 'a-list')?.id).toBe('b1');
    expect(planShoppingList([list('b1'), list('b2', true)], null)?.id).toBe('b2');
  });

  it('active list belongs to this account -> it wins over the default', () => {
    expect(planShoppingList([list('b1'), list('b2', true)], 'b1')?.id).toBe('b1');
  });

  it('no lists -> null', () => {
    expect(planShoppingList([], 'a-list')).toBeNull();
  });
});

describe('purchaseRequestRows', () => {
  const pr = (id: string, over: Partial<PurchaseRequest>): PurchaseRequest =>
    ({
      id, title: `t-${id}`, amount: 10, currency: 'PLN', status: 'PENDING', createdByUserId: 'other',
      createdAt: '2026-12-01T10:00:00Z', votes: [], ...over,
    } as unknown as PurchaseRequest);

  // Catches: decided requests listed as open, and the user's pending vote buried under others.
  it('drops non-pending requests and puts the ones awaiting my vote first, newest first', () => {
    const rows = purchaseRequestRows(
      [
        pr('approved', { status: 'APPROVED', createdAt: '2026-12-05T00:00:00Z' }),
        pr('mine', { createdByUserId: 'me', createdAt: '2026-12-04T00:00:00Z' }),
        pr('voted', { votes: [{ userId: 'me' } as never], createdAt: '2026-12-03T00:00:00Z' }),
        pr('awaitOld', { createdAt: '2026-12-01T00:00:00Z' }),
        pr('awaitNew', { createdAt: '2026-12-02T00:00:00Z' }),
      ],
      'me',
      5,
    );
    expect(rows.map((r) => r.id)).toEqual(['awaitNew', 'awaitOld', 'mine', 'voted']);
    expect(rows.map((r) => r.awaitingMyVote)).toEqual([true, true, false, false]);
  });

  it('caps at 3 by default', () => {
    const many = ['a', 'b', 'c', 'd'].map((id) => pr(id, {}));
    expect(purchaseRequestRows(many, 'me')).toHaveLength(3);
  });

  it('without a user id nothing is awaiting my vote', () => {
    expect(purchaseRequestRows([pr('a', {})], null)[0].awaitingMyVote).toBe(false);
  });
});

describe('groupRows', () => {
  const g = (id: string, over: Partial<GroupSummary> = {}): GroupSummary =>
    ({ id, name: `g-${id}`, emoji: null, currencyCode: 'EUR', status: 'active', memberCount: 2, myBalance: 5, ...over } as GroupSummary);

  // Catches: the section listing every group instead of a short preview.
  it('caps at 3 in store order, with my balance', () => {
    const rows = groupRows([g('a'), g('b', { myBalance: -3 }), g('c'), g('d')]);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(rows[1]).toMatchObject({ name: 'g-b', balance: -3, currencyCode: 'EUR' });
  });

  it('leaves archived groups out', () => {
    expect(groupRows([g('a', { status: 'archived' }), g('b')]).map((r) => r.id)).toEqual(['b']);
  });
});

describe('hasPendingPurchaseRequests', () => {
  const req = (id: string, status: PurchaseRequest['status']) => ({ id, status }) as PurchaseRequest;

  it('is true when the list loaded for this account has a PENDING request', () => {
    expect(hasPendingPurchaseRequests([req('a', 'APPROVED'), req('b', 'PENDING')], true)).toBe(true);
  });

  it('is false when the list loaded for this account has nothing pending', () => {
    expect(hasPendingPurchaseRequests([req('a', 'APPROVED'), req('b', 'REJECTED'), req('c', 'PURCHASED')], true)).toBe(false);
    expect(hasPendingPurchaseRequests([], true)).toBe(false);
  });

  it('is false until the list is loaded for the current account, whatever it holds', () => {
    expect(hasPendingPurchaseRequests([req('a', 'PENDING')], false)).toBe(false);
  });

  it('ignores the store pendingCount: account B loaded with nothing pending shows no dot even if A left a count', () => {
    // Store state after switching from shared account A (pendingCount 3) to B, whose list is empty.
    const store = { pendingCount: 3, requests: [] as PurchaseRequest[], loadedAccountId: 'B' };
    const pending = hasPendingPurchaseRequests(store.requests, store.loadedAccountId === 'B');
    expect(pending).toBe(false);
    expect(planSectionAttention('purchase-requests', { purchaseRequestsPending: pending })).toBe(false);
  });
});

describe('planSectionAttention', () => {
  it('marks purchase requests exactly when one is pending', () => {
    expect(planSectionAttention('purchase-requests', { purchaseRequestsPending: false })).toBe(false);
    expect(planSectionAttention('purchase-requests', { purchaseRequestsPending: true })).toBe(true);
  });

  it('never marks any other section', () => {
    const ids = ['budgets', 'goals', 'debts', 'groups', 'subscriptions', 'wishlist', 'shopping', 'close-out'] as const;
    for (const id of ids) expect(planSectionAttention(id, { purchaseRequestsPending: true })).toBe(false);
  });
});
