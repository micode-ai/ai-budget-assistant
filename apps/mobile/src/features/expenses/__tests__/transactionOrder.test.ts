import { compareTransactionsNewestFirst } from '../transactionOrder';

const day = (d: number) => new Date(2026, 11, d);
const at = (h: number, m: number) => new Date(2026, 11, 16, h, m);

describe('compareTransactionsNewestFirst (ABA-969)', () => {
  it('puts the newer day first', () => {
    const rows = [{ id: 'old', date: day(15) }, { id: 'new', date: day(16) }];
    expect(rows.sort(compareTransactionsNewestFirst).map((r) => r.id)).toEqual(['new', 'old']);
  });

  it('inside one day puts the last created first', () => {
    const rows = [
      { id: 'sink', date: day(16), createdAt: at(22, 46) },
      { id: 'tap', date: day(16), createdAt: at(22, 47) },
      { id: 'dispenser', date: day(16), createdAt: at(22, 49) },
    ];
    expect(rows.sort(compareTransactionsNewestFirst).map((r) => r.id)).toEqual(['dispenser', 'tap', 'sink']);
  });

  it('prefers an explicit time over the creation stamp', () => {
    const rows = [
      { id: 'morning', date: day(16), time: '08:00', createdAt: at(23, 0) },
      { id: 'evening', date: day(16), time: '19:30', createdAt: at(9, 0) },
    ];
    expect(rows.sort(compareTransactionsNewestFirst).map((r) => r.id)).toEqual(['evening', 'morning']);
  });

  it('accepts ISO strings (web rows) and missing stamps', () => {
    const rows = [
      { id: 'none', date: '2026-12-16T00:00:00.000Z' },
      { id: 'stamped', date: '2026-12-16T00:00:00.000Z', createdAt: '2026-12-16T21:00:00.000Z' },
    ];
    expect(rows.sort(compareTransactionsNewestFirst).map((r) => r.id)).toEqual(['stamped', 'none']);
  });
});
