import { periodTitle, resolveWindow, slotsOf, weekdayLabels } from './chart-period.util';

describe('resolveWindow', () => {
  it('this_week in Warsaw on Sunday 23:30 local includes that Sunday', () => {
    // 2026-11-29 is a Sunday; 22:30Z = 23:30 in Warsaw (UTC+1)
    const w = resolveWindow(
      { type: 'spending_period', period: 'this_week' },
      new Date('2026-11-29T22:30:00Z'),
      'Europe/Warsaw',
      null
    );
    expect(w.from).toBe('2026-11-23');
    expect(w.to).toBe('2026-11-29');
    expect(w.prevFrom).toBe('2026-11-16');
    expect(w.prevTo).toBe('2026-11-22');
    expect(w.bucket).toBe('day');
  });

  it('last_week on a Monday morning is the finished Monday to Sunday', () => {
    const w = resolveWindow(
      { type: 'spending_period', period: 'last_week' },
      new Date('2026-12-07T07:10:00Z'),
      'Europe/Warsaw',
      null,
    );
    expect(w).toMatchObject({ from: '2026-11-30', to: '2026-12-06', prevFrom: '2026-11-23', prevTo: '2026-11-29' });
  });

  it('this_week just after local midnight moves to the next week', () => {
    const w = resolveWindow(
      { type: 'spending_period', period: 'this_week' },
      new Date('2026-11-29T23:30:00Z'),
      'Europe/Warsaw',
      null
    );
    expect(w.from).toBe('2026-11-30');
  });

  it('this_month with anchorDay 25 uses the financial month', () => {
    const w = resolveWindow(
      { type: 'spending_period', period: 'this_month' },
      new Date('2026-11-29T12:00:00Z'),
      'UTC',
      25
    );
    expect(w.from).toBe('2026-11-25');
    expect(w.to).toBe('2026-12-24');
    expect(w.prevFrom).toBe('2026-10-25');
    expect(w.prevTo).toBe('2026-11-24');
  });

  it('this_month without an anchor is the calendar month; last_month the one before', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    expect(
      resolveWindow({ type: 'by_category', period: 'this_month' }, now, 'UTC', null)
    ).toMatchObject({ from: '2026-11-01', to: '2026-11-30', bucket: 'day' });
    expect(
      resolveWindow({ type: 'by_category', period: 'last_month' }, now, 'UTC', null)
    ).toMatchObject({
      from: '2026-10-01',
      to: '2026-10-31',
      prevFrom: '2026-09-01',
      prevTo: '2026-09-30',
    });
  });

  it('last_3_months uses week buckets', () => {
    const w = resolveWindow(
      { type: 'spending_period', period: 'last_3_months' },
      new Date('2026-11-29T12:00:00Z'),
      'UTC',
      null
    );
    expect(w.from).toBe('2026-09-01');
    expect(w.to).toBe('2026-11-30');
    expect(w.bucket).toBe('week');
    expect(w.prevTo).toBe('2026-08-31');
  });

  it('custom passes dates through with an equal previous window', () => {
    const w = resolveWindow(
      { type: 'spending_period', period: 'custom', startDate: '2026-11-10', endDate: '2026-11-19' },
      new Date('2026-11-29T12:00:00Z'),
      'UTC',
      null
    );
    expect(w).toEqual({
      from: '2026-11-10',
      to: '2026-11-19',
      prevFrom: '2026-10-31',
      prevTo: '2026-11-09',
      bucket: 'day',
    });
  });

  it('custom ranges above 180 days are bucketed by month, up to 180 by week', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    const long = resolveWindow({ type: 'spending_period', period: 'custom', startDate: '2025-10-01', endDate: '2026-11-04' }, now, 'UTC', null);
    expect(long.bucket).toBe('month');
    const mid = resolveWindow({ type: 'spending_period', period: 'custom', startDate: '2026-06-01', endDate: '2026-11-04' }, now, 'UTC', null);
    expect(mid.bucket).toBe('week');
  });
});

describe('periodTitle', () => {
  it('month periods read as the month name', () => {
    expect(periodTitle('en', 'this_month', '2026-11-01', '2026-11-30', '2026-11-20')).toBe('November 2026');
  });
  it('this_year is a range without the year when inside the current year', () => {
    expect(periodTitle('en', 'this_year', '2026-01-01', '2026-12-31', '2026-12-01')).toBe('Jan 1 – Dec 31');
  });
  it('all_time spanning years shows the year', () => {
    expect(periodTitle('en', 'all_time', '2025-03-04', '2026-12-01', '2026-12-01')).toBe('Mar 4, 2025 – Dec 1, 2026');
  });
});

describe('slotsOf', () => {
  it('week slots start on the Monday of the first week', () => {
    const s = slotsOf('en', { from: '2026-11-01', to: '2026-11-30', bucket: 'week' });
    expect(s.map((x) => x.start)).toEqual(['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
    expect(s[0].label).toBe('Nov 1');
  });
});

describe('weekdayLabels', () => {
  it('seven short names, Monday first, localized', () => {
    expect(weekdayLabels('en')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weekdayLabels('pl')[0]).toBe('pon.');
  });
});
