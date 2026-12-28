import { ledgerGroups, sortByAmount, type Sortable } from '../amountSort';
import type { LedgerRow } from '../desktopTable';

// The real store starts timers on import; only its conversion arithmetic is needed here.
jest.mock('@/stores/exchangeRateStore', () => ({
  convertAmount: (amount: number, from: string, to: string, r: Record<string, number>) =>
    from === to || !r[from] || !r[to] ? amount : (amount / r[from]) * r[to],
}));

const rates = { EUR: 1, HUF: 400 };
const same = (x: Sortable & { id: string }) => x;
const row = (id: string, amount: number, currencyCode = 'EUR', hidden = false) => ({
  id,
  amount,
  currencyCode,
  hidden,
});
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('sortByAmount', () => {
  const rows = [row('a', 20), row('b', 5000, 'HUF'), row('c', 100), row('d', 20)];

  it('leaves the newest-first list as it is', () => {
    expect(sortByAmount(rows, 'newest', same, 'EUR', rates)).toBe(rows);
  });

  it('orders by value in the base currency, ties in input order', () => {
    // 5000 HUF = 12.50 EUR.
    expect(ids(sortByAmount(rows, 'largest', same, 'EUR', rates))).toEqual(['c', 'a', 'd', 'b']);
    expect(ids(sortByAmount(rows, 'smallest', same, 'EUR', rates))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('takes the raw number when a rate is missing', () => {
    expect(ids(sortByAmount(rows, 'largest', same, 'EUR', {}))).toEqual(['b', 'c', 'a', 'd']);
  });

  it('does not reorder the array it was given', () => {
    sortByAmount(rows, 'largest', same, 'EUR', rates);
    expect(ids(rows)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('puts hidden rows last in both directions', () => {
    const withHidden = [row('secret', 999, 'EUR', true), row('a', 20), row('c', 100)];
    expect(ids(sortByAmount(withHidden, 'largest', same, 'EUR', rates))).toEqual(['c', 'a', 'secret']);
    expect(ids(sortByAmount(withHidden, 'smallest', same, 'EUR', rates))).toEqual(['a', 'c', 'secret']);
  });
});

describe('ledgerGroups', () => {
  const expense = (id: string, amount: number, day: number, extra = {}) =>
    ({
      kind: 'expense',
      expense: { id, amount, currencyCode: 'EUR', date: new Date(2026, 11, day), ...extra },
    }) as unknown as LedgerRow;
  const income = (id: string, amount: number, day: number) =>
    ({
      kind: 'income',
      income: { id, amount, currencyCode: 'EUR', date: new Date(2026, 11, day) },
    }) as unknown as LedgerRow;
  const rows = [expense('small', 5, 20), expense('big', 80, 1), income('pay', 50, 10)];
  const order = (r: ReturnType<typeof ledgerGroups>) =>
    r.groups.flatMap((g) => g.rows).map((x) => (x.kind === 'expense' ? x.expense.id : x.income.id));

  it('groups by day when sorted by date, either way', () => {
    const desc = ledgerGroups(rows, 'date', 'desc', 'EUR', rates, 'me');
    expect(desc.flat).toBe(false);
    expect(desc.groups.map((g) => g.day)).toEqual(['2026-12-20', '2026-12-10', '2026-12-01']);
    expect(order(ledgerGroups(rows, 'date', 'asc', 'EUR', rates, 'me'))).toEqual(['big', 'pay', 'small']);
  });

  it('sorts across days by size when sorted by amount', () => {
    const desc = ledgerGroups(rows, 'amount', 'desc', 'EUR', rates, 'me');
    expect(desc.flat).toBe(true);
    expect(desc.groups).toHaveLength(1);
    expect(order(desc)).toEqual(['big', 'pay', 'small']);
    expect(order(ledgerGroups(rows, 'amount', 'asc', 'EUR', rates, 'me'))).toEqual(['small', 'pay', 'big']);
  });

  it("puts another member's private expense last", () => {
    const secret = expense('secret', 500, 2, { isPrivate: true, userId: 'partner' });
    expect(order(ledgerGroups([secret, ...rows], 'amount', 'desc', 'EUR', rates, 'me')).pop()).toBe('secret');
  });

  it('has no group for no rows', () => {
    expect(ledgerGroups([], 'amount', 'desc', 'EUR', rates, 'me').groups).toEqual([]);
  });
});
