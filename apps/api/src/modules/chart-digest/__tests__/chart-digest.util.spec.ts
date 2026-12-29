import { isChartDigestDue, chartDigestPeriodKey, digestChartPeriod } from '../chart-digest-schedule.util';
import { parseChartDigestArgs } from '../chart-digest-command.util';

describe('isChartDigestDue', () => {
  const createdAt = new Date('2026-01-01T00:00:00Z');
  const monday8 = new Date('2026-12-07T08:30:00Z'); // Monday
  it('weekly fires on the right day and hour', () => {
    expect(isChartDigestDue({ now: monday8, timeZone: 'UTC', cadence: 'weekly', day: 1, hour: 8, lastSentAt: null, createdAt })).toBe(true);
    expect(isChartDigestDue({ now: monday8, timeZone: 'UTC', cadence: 'weekly', day: 2, hour: 8, lastSentAt: null, createdAt })).toBe(false);
    expect(isChartDigestDue({ now: monday8, timeZone: 'UTC', cadence: 'weekly', day: 1, hour: 9, lastSentAt: null, createdAt })).toBe(false);
  });
  it('stays due for a few hours, but not for a schedule made after the slot', () => {
    const at = (h: string) => new Date(`2026-12-07T${h}:10:00Z`);
    const base = { timeZone: 'UTC', cadence: 'weekly' as const, day: 1, hour: 8, lastSentAt: null };
    expect(isChartDigestDue({ ...base, now: at('11'), createdAt })).toBe(true);
    expect(isChartDigestDue({ ...base, now: at('12'), createdAt })).toBe(false);
    expect(isChartDigestDue({ ...base, now: at('07'), createdAt })).toBe(false);
    expect(isChartDigestDue({ ...base, now: at('10'), createdAt: at('09') })).toBe(false);
  });
  it('reads a stored weekly this_week as the finished week', () => {
    expect(digestChartPeriod('weekly', 'this_week')).toBe('last_week');
    expect(digestChartPeriod('monthly', 'last_month')).toBe('last_month');
  });
  it('respects the resend guard', () => {
    const recent = new Date(monday8.getTime() - 2 * 86400000);
    expect(isChartDigestDue({ now: monday8, timeZone: 'UTC', cadence: 'weekly', day: 1, hour: 8, lastSentAt: recent, createdAt })).toBe(false);
  });
  it('monthly fires on the day of month in the user timezone', () => {
    const now = new Date('2026-12-01T07:00:00Z'); // 08:00 in Warsaw
    expect(isChartDigestDue({ now, timeZone: 'Europe/Warsaw', cadence: 'monthly', day: 1, hour: 8, lastSentAt: null, createdAt })).toBe(true);
    expect(isChartDigestDue({ now, timeZone: 'UTC', cadence: 'monthly', day: 1, hour: 8, lastSentAt: null, createdAt })).toBe(false);
  });
  it('period keys differ per cadence', () => {
    expect(chartDigestPeriodKey(monday8, 'UTC', 'weekly')).toMatch(/^2026-W\d\d$/);
    expect(chartDigestPeriodKey(monday8, 'UTC', 'monthly')).toBe('2026-12');
  });
});

describe('parseChartDigestArgs', () => {
  it('parses chart + cadence', () => {
    expect(parseChartDigestArgs('merchants weekly')).toEqual({ chartType: 'top_merchants', cadence: 'weekly', period: 'last_week', day: 1, hour: 8 });
    expect(parseChartDigestArgs('Categories MONTHLY')?.period).toBe('last_month');
  });
  it('rejects junk', () => {
    expect(parseChartDigestArgs('')).toBeNull();
    expect(parseChartDigestArgs('merchants daily')).toBeNull();
    expect(parseChartDigestArgs('pie weekly')).toBeNull();
  });
});
