import { matchPayments, serviceCosts, type CostExpense, type CostPayment } from './service-payments';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const pay = (id: string, day: string, amount: number, over: Partial<CostPayment> = {}): CostPayment => ({
  id, dueDate: d(day), amount, currencyCode: 'PLN', service: 'gas', name: 'Gas plan', expenseId: null, ...over,
});
const exp = (id: string, day: string, amount: number, over: Partial<CostExpense> = {}): CostExpense => ({
  id, date: d(day), amount, currencyCode: 'PLN', title: id, chosen: null, readingKind: null, supplier: null, detected: null, inBills: true, ...over,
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
  const totals = (payments: CostPayment[], expenses: CostExpense[]) => serviceCosts(payments, expenses, same).services.map((s) => [s.service, s.total]);

  it('counts a linked, a matched and an unrecorded payment once each, under the service', () => {
    const { services } = serviceCosts(
      [pay('linked', '2026-10-15', 474, { expenseId: 'e1' }), pay('found', '2026-11-15', 691), pay('unknown', '2026-09-15', 300)],
      [exp('e1', '2026-10-14', 474), exp('e2', '2026-11-13', 691)],
      same,
    );
    expect(services).toEqual([{ service: 'gas', total: 1465, months: [
      { month: '2026-09', amount: 300, bills: [{ expenseId: null, title: 'Gas plan', date: '2026-09-15', amount: 300 }] },
      { month: '2026-10', amount: 474, bills: [{ expenseId: 'e1', title: 'e1', date: '2026-10-14', amount: 474 }] },
      { month: '2026-11', amount: 691, bills: [{ expenseId: 'e2', title: 'e2', date: '2026-11-13', amount: 691 }] },
    ] }]);
  });

  it('takes the first of: own choice, reading, plan, supplier choice, name, other', () => {
    const all = { chosen: 'water', readingKind: 'gas', supplier: 'phone', detected: 'rent' };
    const plan = [pay('p', '2026-10-15', 10, { expenseId: 'e', service: 'heating' })];
    const e = (over: Partial<CostExpense>) => [exp('e', '2026-10-15', 10, { ...all, ...over })];
    expect(totals(plan, e({}))).toEqual([['water', 10]]);
    expect(totals(plan, e({ chosen: null }))).toEqual([['gas', 10]]);
    expect(totals(plan, e({ chosen: null, readingKind: null }))).toEqual([['heating', 10]]);
    expect(totals([], e({ chosen: null, readingKind: null }))).toEqual([['phone', 10]]);
    expect(totals([], e({ chosen: null, readingKind: null, supplier: null }))).toEqual([['rent', 10]]);
    expect(totals([], [exp('e', '2026-10-15', 10)])).toEqual([['other', 10]]);
    expect(totals([], [exp('e', '2026-10-15', 10, { inBills: false })])).toEqual([]);
  });

  it('keeps what is not a bill apart, so it can be brought back', () => {
    const r = serviceCosts([], [exp('e', '2026-10-15', 10, { supplier: 'none' }), exp('f', '2026-10-15', 5, { supplier: 'none', chosen: 'gas' })], same);
    expect(r.ignored.map((b) => b.expenseId)).toEqual(['e']);
    expect(r.services.map((s) => s.service)).toEqual(['gas']);
  });

  it('one expense covering several payments counts once', () => {
    const r = [pay('a', '2026-10-15', 100, { expenseId: 'e' }), pay('b', '2026-11-15', 100, { expenseId: 'e' })];
    expect(totals(r, [exp('e', '2026-10-10', 200)])).toEqual([['gas', 200]]);
  });

  it('leaves out an amount with an unknown rate', () => {
    expect(serviceCosts([], [exp('e', '2026-10-10', 200)], () => null).services).toEqual([]);
  });
});
