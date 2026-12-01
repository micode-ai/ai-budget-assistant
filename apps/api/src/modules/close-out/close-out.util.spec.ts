import { addOneMonth, closeOutPeriod, countMissingRecurring, ymd } from './close-out.util';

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

  it('addOneMonth clamps to a shorter month', () => {
    expect(ymd(addOneMonth(new Date(2026, 0, 31)))).toBe('2026-02-28');
  });

  it('counts monthly series due this period with no instance yet', () => {
    const start = new Date(2026, 10, 1);
    const end = new Date(2026, 10, 30);
    const rows = [
      { recurringId: 'a', date: new Date(2026, 9, 20) }, // due 20 Nov, not logged
      { recurringId: 'b', date: new Date(2026, 10, 3) }, // already logged
      { recurringId: 'c', date: new Date(2026, 7, 20) }, // lapsed series, next was Sep
    ];
    expect(countMissingRecurring(rows, start, end)).toBe(1);
  });
});
