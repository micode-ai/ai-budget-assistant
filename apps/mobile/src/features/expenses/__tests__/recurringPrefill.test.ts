import { resolveRecurringPrefill, pickRecurringId, resolveLocalCategoryId, parseRecurringPeriod } from '../recurringPrefill';

const exp = (o: Record<string, unknown>) =>
  ({ isDeleted: false, amount: 10, currencyCode: 'EUR', description: 'Water', merchant: 'Utility', categoryId: 'c1', ...o }) as never;

describe('recurringPrefill', () => {
  it('returns the prefill untouched without a recurringId', () => {
    const i = { amount: '5' };
    expect(resolveRecurringPrefill(i, [], [])).toBe(i);
  });

  it('fills gaps from the latest-dated expense of the series', () => {
    const r = resolveRecurringPrefill(
      { recurringId: 'r1', recurringPeriod: 'monthly' },
      [
        exp({ recurringId: 'r1', date: '2026-10-01', amount: 40 }),
        exp({ recurringId: 'r1', date: '2026-11-01', amount: 55 }),
        exp({ recurringId: 'r2', date: '2026-12-01', amount: 99 }),
        exp({ recurringId: 'r1', date: '2026-12-01', amount: 1, isDeleted: true }),
      ],
      [],
    );
    expect(r).toMatchObject({ amount: '55', currencyCode: 'EUR', description: 'Water', categoryId: 'c1', recurringId: 'r1' });
  });

  it('explicit fields win over the template', () => {
    const r = resolveRecurringPrefill({ recurringId: 'r1', amount: '70' }, [exp({ recurringId: 'r1', date: '2026-11-01' })], []);
    expect(r?.amount).toBe('70');
  });

  it('keeps the series attached when nothing is loaded', () => {
    expect(resolveRecurringPrefill({ recurringId: 'r1' }, [], [])).toMatchObject({ recurringId: 'r1' });
  });

  it('maps a server category id to the local row via clientId', () => {
    expect(resolveLocalCategoryId('srv', [{ id: 'local', clientId: 'srv' }])).toBe('local');
    expect(resolveLocalCategoryId('x', [])).toBe('x');
    expect(resolveLocalCategoryId(undefined, [])).toBeUndefined();
  });

  it('reuses the series id and only generates a new one for a new series', () => {
    const gen = jest.fn(() => 'new');
    expect(pickRecurringId('r1', true, gen)).toBe('r1');
    expect(gen).not.toHaveBeenCalled();
    expect(pickRecurringId(undefined, true, gen)).toBe('new');
    expect(pickRecurringId('r1', false, gen)).toBeUndefined();
  });

  it('parses only known periods', () => {
    expect(parseRecurringPeriod('yearly')).toBe('yearly');
    expect(parseRecurringPeriod('daily')).toBeUndefined();
  });
});
