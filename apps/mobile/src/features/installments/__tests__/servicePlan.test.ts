import type { InstallmentPlan } from '@budget/shared-types';
import { committedOf } from '../installmentDisplay';
import { addRow, buildServicePlanInput, evenRows, overlappingSeries, rowsFromPayments, planTitle } from '../servicePlan';

const TODAY = '2026-12-29';
const values = {
  service: 'gas' as const, name: '', fallbackName: 'Gas', propertyLabel: '', currencyCode: 'PLN', categoryId: null,
};

describe('payment rows', () => {
  it('takes past dates of a read table for paid ones', () => {
    const rows = rowsFromPayments([{ dueDate: '2026-12-01', amount: 474 }, { dueDate: TODAY, amount: 691.5 }], TODAY);
    expect(rows.map((r) => [r.amount, r.paid])).toEqual([['474.00', true], ['691.50', false]]);
  });

  it('keeps the last day of a month without drifting', () => {
    expect(evenRows(100, 4, '2027-01-31', TODAY).map((r) => r.dueDate)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('adds a row a month after the latest one', () => {
    const rows = addRow(rowsFromPayments([{ dueDate: '2027-02-01', amount: 5 }, { dueDate: '2027-01-01', amount: 9 }], TODAY), TODAY);
    expect(rows[2]).toMatchObject({ dueDate: '2027-03-01', amount: '5.00', paid: false });
    expect(addRow([], TODAY)[0]).toMatchObject({ dueDate: TODAY, amount: '' });
  });
});

describe('buildServicePlanInput', () => {
  it('names the plan after the service and marks paid rows only', () => {
    const rows = rowsFromPayments([{ dueDate: '2026-12-01', amount: 474 }, { dueDate: '2027-01-01', amount: 691 }], TODAY);
    expect(buildServicePlanInput({ ...values, rows }, Number)).toEqual({
      ok: true,
      input: {
        name: 'Gas', currencyCode: 'PLN', service: 'gas',
        payments: [{ dueDate: '2026-12-01', amount: 474, paid: true }, { dueDate: '2027-01-01', amount: 691 }],
      },
    });
  });

  it('points at the row without an amount', () => {
    const rows = addRow(rowsFromPayments([{ dueDate: '2027-01-01', amount: 5 }], TODAY), TODAY).map((r, i) => (i ? { ...r, amount: '' } : r));
    expect(buildServicePlanInput({ ...values, rows }, parseFloat)).toEqual({ ok: false, error: { code: 'rowInvalid', seq: 2 } });
    expect(buildServicePlanInput({ ...values, rows: [] }, parseFloat)).toEqual({ ok: false, error: { code: 'noRows' } });
  });
});

describe('overlappingSeries', () => {
  const now = new Date(2026, 11, 29);
  const e = (id: string, over: object = {}) =>
    ({
      id, isRecurring: true, recurringId: id, recurringPeriod: 'monthly', recurringEndsOn: null, isDeleted: false,
      date: new Date(2026, 11, 5), categoryId: 'other', merchant: 'Shop', description: '', amount: 691, currencyCode: 'PLN', ...over,
    }) as never;
  const ids = (list: never[], plan = { name: 'North Gasworks', categoryId: 'bills' }) =>
    overlappingSeries(list, plan, now).map((x: { id: string }) => x.id);

  it('finds a running repeat by category or by a word of the name', () => {
    expect(ids([e('a', { categoryId: 'bills' }), e('b', { merchant: 'GASWORKS sp.' }), e('c')])).toEqual(['a', 'b']);
  });

  it('skips an ended, stopped or deleted repeat and offers a series once, by its latest row', () => {
    expect(
      ids([
        e('ended', { categoryId: 'bills', recurringEndsOn: '2026-12-10' }),
        e('stopped', { categoryId: 'bills', isRecurring: false }),
        e('deleted', { categoryId: 'bills', isDeleted: true }),
        e('old', { categoryId: 'bills', recurringId: 's', date: new Date(2026, 10, 5) }),
        e('new', { categoryId: 'bills', recurringId: 's' }),
      ]),
    ).toEqual(['new']);
  });
});

it('committedOf sums unpaid payments of the next 30 days per currency, overdue ones too', () => {
  const plan = (currencyCode: string) =>
    ({
      currencyCode,
      payments: [
        { status: 'paid', dueDate: '2026-12-01', amount: 1 },
        { status: 'pending', dueDate: '2026-12-20', amount: 10.1 },
        { status: 'pending', dueDate: '2027-01-10', amount: 20.2 },
        { status: 'pending', dueDate: '2027-03-01', amount: 40 },
      ],
    }) as unknown as InstallmentPlan;
  expect(committedOf([plan('PLN'), plan('EUR')], new Date(2026, 11, 29))).toEqual([
    { currencyCode: 'PLN', amount: 30.3 },
    { currencyCode: 'EUR', amount: 30.3 },
  ]);
});

describe('planTitle', () => {
  const t = (k: string) => k;
  it('keeps a real name and names an unnamed plan in the app language', () => {
    expect(planTitle('PGNiG', 'gas', t)).toBe('PGNiG');
    expect(planTitle('План оплат', 'gas', t)).toBe('utilities.kinds.gas');
    expect(planTitle('План оплат', 'other', t)).toBe('servicePlans.detailTitle');
  });
});
