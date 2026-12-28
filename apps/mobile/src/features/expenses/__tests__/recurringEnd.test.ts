import { resolveSeriesEnd, type SeriesEndChoice } from '../recurringEnd';

const choice = (over: Partial<SeriesEndChoice>): SeriesEndChoice => ({
  endsMode: 'never',
  endsDate: new Date(2026, 5, 30),
  endsCount: '',
  ...over,
});
const first = new Date(2026, 0, 20, 12);

describe('resolveSeriesEnd', () => {
  it('is null for never and the picked day for a date', () => {
    expect(resolveSeriesEnd(choice({}), first, 'monthly', -1)).toBeNull();
    expect(resolveSeriesEnd(choice({ endsMode: 'date' }), first, 'monthly', -1)).toBe('2026-06-30');
  });
  it('counts the first expense as payment 1, or counts only payments to come', () => {
    const twelve = choice({ endsMode: 'count', endsCount: '12' });
    expect(resolveSeriesEnd(twelve, first, 'monthly', -1)).toBe('2026-12-31');
    expect(resolveSeriesEnd(twelve, first, 'monthly', 0)).toBe('2027-01-31');
  });
  it('reads a pulled date as its calendar day in every time zone', () => {
    const three = choice({ endsMode: 'count', endsCount: '3' });
    expect(resolveSeriesEnd(three, new Date('2026-01-01T00:00:00.000Z'), 'monthly', -1)).toBe('2026-03-31');
  });
  it('rejects an unusable count', () => {
    for (const endsCount of ['', '0', '1.5', 'abc', '601']) {
      expect(resolveSeriesEnd(choice({ endsMode: 'count', endsCount }), first, 'monthly', -1)).toBeUndefined();
    }
  });
});
