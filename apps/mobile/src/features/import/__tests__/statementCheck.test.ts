import type { ImportRow } from '@budget/shared-types';
import { confirmableIds, isWithinStatement, statementRange } from '../statementCheck';

const row = (date: string, over: Partial<ImportRow> = {}) =>
  ({ idx: 0, date, alreadyImported: true, ...over }) as ImportRow;

describe('statementCheck', () => {
  it('collects matched ids, and none after a currency correction', () => {
    const rows = [row('2026-11-01', { matchedExpenseId: 'a' }), row('2026-11-02')];
    expect(confirmableIds(rows)).toEqual(['a']);
    expect(confirmableIds(rows, 'PLN', 'PLN')).toEqual(['a']);
    expect(confirmableIds(rows, 'EUR', 'PLN')).toEqual([]);
  });

  it('spans the statement dates', () => {
    expect(statementRange([row('2026-11-09'), row('2026-11-01')])).toEqual({ from: '2026-11-01', to: '2026-11-09' });
    expect(statementRange([])).toBeNull();
  });

  it('keeps cash and planned entries out of the leftovers', () => {
    const range = { from: '2026-11-01', to: '2026-11-30' };
    expect(isWithinStatement({ day: '2026-11-30' }, range)).toBe(true);
    expect(isWithinStatement({ day: '2026-12-01' }, range)).toBe(false);
    expect(isWithinStatement({ day: '2026-11-02', paymentMethod: 'cash' }, range)).toBe(false);
    expect(isWithinStatement({ day: '2026-11-02', isPlanned: true }, range)).toBe(false);
  });
});
