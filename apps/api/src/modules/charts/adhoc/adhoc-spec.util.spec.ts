import { adhocWindow, normalizeSpec } from './adhoc-spec.util';
import { resolveWindow } from '../chart-period.util';
import type { AdhocChartSpec } from './adhoc-chart.types';

const NOW = new Date('2026-12-01T10:00:00Z');
const TZ = 'UTC';

const spec = (over: Partial<AdhocChartSpec> = {}): AdhocChartSpec => ({
  measure: 'expense',
  subjectKind: 'auto',
  groupBy: 'category',
  form: 'pie',
  period: 'this_month',
  ...over,
});

describe('normalizeSpec', () => {
  it('rejects an unknown or missing groupBy', () => {
    expect(normalizeSpec({ groupBy: 'bogus' })).toBeNull();
    expect(normalizeSpec({})).toBeNull();
  });
  it('defaults measure to expense', () => {
    expect(normalizeSpec({ groupBy: 'category' })?.measure).toBe('expense');
  });
  it('defaults form by grouping', () => {
    expect(normalizeSpec({ groupBy: 'category' })?.form).toBe('pie');
    expect(normalizeSpec({ groupBy: 'merchant' })?.form).toBe('pie');
    for (const g of ['day', 'week', 'month']) {
      expect(normalizeSpec({ groupBy: g })?.form).toBe('bar');
    }
  });
  it('coerces invalid form/grouping pairs', () => {
    expect(normalizeSpec({ groupBy: 'month', form: 'pie' })?.form).toBe('bar');
    expect(normalizeSpec({ groupBy: 'category', form: 'line' })?.form).toBe('pie');
    expect(normalizeSpec({ groupBy: 'day', form: 'line' })?.form).toBe('line');
    expect(normalizeSpec({ groupBy: 'category', form: 'bar' })?.form).toBe('bar');
  });
  it('phase-2 groupings: item/weekday/member forms', () => {
    expect(normalizeSpec({ groupBy: 'item', form: 'line' })?.form).toBe('pie');
    expect(normalizeSpec({ groupBy: 'item', form: 'bar' })?.form).toBe('bar');
    expect(normalizeSpec({ groupBy: 'weekday', form: 'pie' })?.form).toBe('bar');
    expect(normalizeSpec({ groupBy: 'weekday' })?.form).toBe('bar');
    expect(normalizeSpec({ groupBy: 'member' })?.form).toBe('pie');
    expect(normalizeSpec({ groupBy: 'member' })?.groupBy).toBe('member');
  });
  it('coerces income item grouping to category', () => {
    expect(normalizeSpec({ measure: 'income', groupBy: 'item' })?.groupBy).toBe('category');
  });
  it('coerces income merchant grouping to category', () => {
    expect(normalizeSpec({ measure: 'income', groupBy: 'merchant' })?.groupBy).toBe('category');
    expect(normalizeSpec({ measure: 'expense', groupBy: 'merchant' })?.groupBy).toBe('merchant');
  });
  it('trims, keeps untranslated and caps the subject', () => {
    expect(normalizeSpec({ groupBy: 'category', subject: '  ремонт ' })?.subject).toBe('ремонт');
    expect(normalizeSpec({ groupBy: 'category', subject: '   ' })?.subject).toBeUndefined();
    expect(normalizeSpec({ groupBy: 'category', subject: 'a'.repeat(120) })?.subject).toHaveLength(
      80
    );
  });
  it('keeps dates only for custom', () => {
    const base = { groupBy: 'category', startDate: '2026-01-01', endDate: '2026-02-01' };
    const custom = normalizeSpec({ ...base, period: 'custom' });
    expect(custom?.startDate).toBe('2026-01-01');
    expect(custom?.endDate).toBe('2026-02-01');
    const other = normalizeSpec({ ...base, period: 'this_week' });
    expect(other?.startDate).toBeUndefined();
    expect(other?.endDate).toBeUndefined();
  });
});

describe('adhocWindow', () => {
  const win = (s: AdhocChartSpec, earliest: string | null = null) =>
    adhocWindow(s, NOW, TZ, null, earliest);

  it('this_year is the calendar year', () => {
    const w = win(spec({ period: 'this_year' }));
    expect([w.from, w.to]).toEqual(['2026-01-01', '2026-12-31']);
  });
  it('all_time starts at the earliest transaction and ends today', () => {
    const w = win(spec({ period: 'all_time' }), '2025-03-04');
    expect([w.from, w.to]).toEqual(['2025-03-04', '2026-12-01']);
  });
  it('all_time without data falls back to this financial month', () => {
    const w = win(spec({ period: 'all_time' }));
    expect([w.from, w.to]).toEqual(['2026-12-01', '2026-12-31']);
  });
  it.each(['this_week', 'this_month', 'last_month', 'last_3_months'] as const)(
    'shared period %s equals resolveWindow',
    (period) => {
      const w = win(spec({ period }));
      const r = resolveWindow({ type: 'by_category', period }, NOW, TZ, null);
      expect([w.from, w.to]).toEqual([r.from, r.to]);
    }
  );
  it('custom uses the given dates', () => {
    const w = win(spec({ period: 'custom', startDate: '2026-05-01', endDate: '2026-05-10' }));
    expect([w.from, w.to]).toEqual(['2026-05-01', '2026-05-10']);
  });
  it('bucket is the groupBy for time groupings while it has at most 60 slots', () => {
    expect(win(spec({ groupBy: 'week', form: 'bar', period: 'this_week' })).bucket).toBe('week');
    expect(win(spec({ groupBy: 'day', form: 'bar', period: 'this_month' })).bucket).toBe('day');
    expect(
      win(spec({ groupBy: 'day', form: 'bar', period: 'custom', startDate: '2026-01-01', endDate: '2026-03-01' })).bucket
    ).toBe('day'); // exactly 60 days
  });
  it('coarsens a time grouping past 60 slots: day -> week -> month', () => {
    const t = (groupBy: AdhocChartSpec['groupBy'], period: AdhocChartSpec['period'], earliest: string | null = null) =>
      win(spec({ groupBy, form: 'bar', period }), earliest).bucket;
    expect(t('day', 'this_year')).toBe('week'); // 365 days -> 53 weeks
    expect(
      win(spec({ groupBy: 'day', form: 'bar', period: 'custom', startDate: '2026-01-01', endDate: '2026-03-02' })).bucket
    ).toBe('week'); // 61 days
    expect(t('week', 'all_time', '2020-06-10')).toBe('month'); // ~330 weeks
    expect(t('day', 'all_time', '2020-06-10')).toBe('month'); // weeks still > 60
    expect(t('month', 'all_time', '2000-01-01')).toBe('month'); // month is the coarsest
    expect(t('week', 'all_time', '2026-01-01')).toBe('week'); // 49 weeks
  });
  it('bucket is derived from the span otherwise', () => {
    const b = (period: AdhocChartSpec['period'], earliest: string | null = null) =>
      win(spec({ period }), earliest).bucket;
    expect(b('this_week')).toBe('day');
    expect(b('last_3_months')).toBe('week');
    expect(b('this_year')).toBe('month');
    expect(b('all_time', '2025-03-04')).toBe('month');
  });
});
