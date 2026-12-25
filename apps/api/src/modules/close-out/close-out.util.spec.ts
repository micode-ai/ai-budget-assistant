import { closeOutPeriod, duplicateGroupKey, ymd } from './close-out.util';

describe('close-out util', () => {
  it('daysLeft is 2 two days before a calendar month ends', () => {
    expect(closeOutPeriod(new Date(2026, 10, 28, 12), null).daysLeft).toBe(2);
    expect(closeOutPeriod(new Date(2026, 10, 30, 12), null).daysLeft).toBe(0);
  });

  it('honours the financial-month anchor', () => {
    const p = closeOutPeriod(new Date(2026, 10, 7, 12), 10);
    expect(ymd(p.end)).toBe('2026-11-09');
    expect(p.daysLeft).toBe(2);
  });

  it('a duplicate group is the same whatever the order, and new when a record joins it', () => {
    expect(duplicateGroupKey(['b', 'a'])).toBe(duplicateGroupKey(['a', 'b']));
    expect(duplicateGroupKey(['a', 'b', 'c'])).not.toBe(duplicateGroupKey(['a', 'b']));
  });
});
