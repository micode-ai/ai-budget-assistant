import { captureView, isEmptyView, narrowsBeyondPeriod, viewMatches, resolveView, parseStoredViews, type SavedView, type ScreenFilterState } from '../savedViews';

const base: ScreenFilterState = { kind: 'expenses', dateRange: 'month', searchQuery: ' pizza ', categoryIds: ['c1'], merchants: [], payment: null };
const mk = (s: Partial<SavedView> = {}): SavedView => ({ id: '1', name: 'n', createdAt: '2026-01-01', ...captureView(base), ...s });

describe('savedViews', () => {
  it('captures period relatively and trims query', () => {
    expect(captureView(base)).toMatchObject({ period: 'month', query: 'pizza' });
  });
  it('does not capture a custom (fixed) period', () => {
    expect(captureView({ ...base, dateRange: 'custom' }).period).toBeNull();
  });
  it('detects an empty view', () => {
    expect(isEmptyView(captureView({ kind: 'all', dateRange: 'all', searchQuery: '', categoryIds: [], merchants: [], payment: null }))).toBe(true);
    expect(isEmptyView(captureView(base))).toBe(false);
  });
  it('offers saving on the phone only for more than a tab and a period', () => {
    const phone: ScreenFilterState = { kind: 'expenses', dateRange: 'week', searchQuery: ' ', categoryIds: [], merchants: [], payment: null };
    expect(narrowsBeyondPeriod(captureView(phone))).toBe(false);
    expect(narrowsBeyondPeriod(captureView({ ...phone, searchQuery: 'pizza' }))).toBe(true);
    expect(narrowsBeyondPeriod(captureView({ ...phone, categoryIds: ['c1'] }))).toBe(true);
    expect(narrowsBeyondPeriod(captureView({ ...phone, merchants: ['Lidl'] }))).toBe(true);
    expect(narrowsBeyondPeriod(captureView({ ...phone, payment: 'cash' }))).toBe(true);
  });
  it('matches live state, ignoring case and order; null period matches any', () => {
    expect(viewMatches(mk(), base)).toBe(true);
    expect(viewMatches(mk({ query: 'PIZZA' }), base)).toBe(true);
    expect(viewMatches(mk({ period: null }), { ...base, dateRange: 'year' })).toBe(true);
    expect(viewMatches(mk(), { ...base, dateRange: 'year' })).toBe(false);
  });
  it('drops unknown categories but keeps the sentinel', () => {
    const v = resolveView(mk({ categoryIds: ['c1', 'gone', '__none__'] }), new Set(['c1']), '__none__');
    expect(v.categoryIds).toEqual(['c1', '__none__']);
  });
  it('parses garbage safely', () => {
    expect(parseStoredViews('nope')).toEqual([]);
    expect(parseStoredViews('{"a":1}')).toEqual([]);
    expect(parseStoredViews(JSON.stringify([{ id: 'a', name: 'x', period: 'bogus' }]))[0]).toMatchObject({ period: null, kind: 'all' });
  });
});

describe('payment filter in a saved view', () => {
  it('is captured, matched and survives storage', () => {
    const state: ScreenFilterState = { ...base, payment: 'card:1234' };
    const view = { ...captureView(state), id: '1', name: 'Visa', createdAt: '2026-01-01' };
    expect(parseStoredViews(JSON.stringify([view]))[0].payment).toBe('card:1234');
    expect(viewMatches(view, state)).toBe(true);
    expect(viewMatches(view, base)).toBe(false);
  });

  it('reads a view saved before the field existed', () => {
    expect(parseStoredViews(JSON.stringify([{ id: '1', name: 'old' }]))[0].payment).toBeNull();
  });
});
