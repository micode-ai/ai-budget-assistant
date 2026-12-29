import { matchPayments, serviceCosts, type CostExpense, type CostPayment } from './service-payments';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const pay = (id: string, day: string, amount: number, over: Partial<CostPayment> = {}): CostPayment => ({
  id, dueDate: d(day), amount, currencyCode: 'PLN', service: 'gas', expenseId: null, ...over,
});
const exp = (id: string, day: string, amount: number, over: Partial<CostExpense> = {}): CostExpense => ({
  id, date: d(day), amount, currencyCode: 'PLN', readingKind: null, ...over,
});
const same = (n: number) => n;

describe('matchPayments', () => {
  const ids = (r: { payment: { id: string }; expense: { id: string } }[]) => r.map((m) => `${m.payment.id}-${m.expense.id}`).sort();

  it('pairs equal amounts by the closest date, each once', () => {
    const payments = [pay('p1', '2026-10-15', 691), pay('p2', '2026-11-15', 691)];
    expect(ids(matchPayments(payments, [exp('nov', '2026-11-12', 691), exp('oct', '2026-10-20', 691)]))).toEqual(['p1-oct', 'p2-nov']);
    expect(ids(matchPayments(payments, [exp('nov', '2026-11-12', 691)]))).toEqual(['p2-nov']);
  });

  it('refuses another amount, currency or a date too far away', () => {
    const p = [pay('p1', '2026-10-15', 691)];
    expect(matchPayments(p, [exp('a', '2026-10-15', 680), exp('b', '2026-10-15', 691, { currencyCode: 'EUR' }), exp('c', '2026-11-20', 691), exp('d', '2026-09-20', 691)])).toEqual([]);
  });

  it('takes a rounded amount paid weeks late, an exact one first', () => {
    const p = [pay('p1', '2026-12-01', 690)];
    expect(ids(matchPayments(p, [exp('late', '2026-12-29', 691)]))).toEqual(['p1-late']);
    expect(ids(matchPayments(p, [exp('near', '2026-12-02', 691), exp('exact', '2026-12-10', 690)]))).toEqual(['p1-exact']);
  });

  it('takes the preferred expense over a closer one', () => {
    const r = matchPayments([pay('p1', '2026-10-15', 100)], [exp('shoes', '2026-10-15', 100), exp('gas', '2026-10-20', 100)], (_, e) => e.id === 'gas');
    expect(ids(r)).toEqual(['p1-gas']);
  });
});

describe('serviceCosts', () => {
  it('counts a linked, a matched and an unrecorded payment once each, under the service', () => {
    const r = serviceCosts(
      [pay('linked', '2026-10-15', 474, { expenseId: 'e1' }), pay('found', '2026-11-15', 691), pay('unknown', '2026-09-15', 300)],
      [exp('e1', '2026-10-14', 474), exp('e2', '2026-11-13', 691)],
      same, true,
    );
    expect(r).toEqual([{ service: 'gas', total: 1465, months: [
      { month: '2026-09', amount: 300 }, { month: '2026-10', amount: 474 }, { month: '2026-11', amount: 691 },
    ] }]);
  });

  it('puts a reading under its kind and the rest of the bills under other', () => {
    const expenses = [exp('e1', '2026-12-16', 133.1, { readingKind: 'electricity' }), exp('e2', '2026-12-10', 50)];
    expect(serviceCosts([], expenses, same, true).map((s) => [s.service, s.total])).toEqual([['electricity', 133.1], ['other', 50]]);
    expect(serviceCosts([], expenses, same, false).map((s) => s.service)).toEqual(['electricity']);
  });

  it('one expense covering several payments counts once', () => {
    const r = serviceCosts([pay('a', '2026-10-15', 100, { expenseId: 'e' }), pay('b', '2026-11-15', 100, { expenseId: 'e' })], [exp('e', '2026-10-10', 200)], same, true);
    expect(r[0].total).toBe(200);
  });

  it('leaves out an amount with an unknown rate', () => {
    expect(serviceCosts([], [exp('e', '2026-10-10', 200)], () => null, true)).toEqual([]);
  });
});
