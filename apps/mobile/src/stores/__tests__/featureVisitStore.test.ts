import { resolveVisited, useFeatureVisitStore } from '../featureVisitStore';

beforeEach(() => {
  jest.useFakeTimers();
  useFeatureVisitStore.getState().reset();
});
afterEach(() => jest.useRealTimers());

describe('featureVisitStore', () => {
  it('keeps the FIRST date; a later call does not overwrite', () => {
    jest.setSystemTime(new Date(2026, 5, 1, 12));
    useFeatureVisitStore.getState().markVisited(['a']);
    jest.setSystemTime(new Date(2026, 8, 9, 12));
    useFeatureVisitStore.getState().markVisited(['a']);
    expect(useFeatureVisitStore.getState().visited).toEqual({ a: '2026-06-01' });
  });

  it('adds several ids at once and keeps old ones when new ones arrive', () => {
    jest.setSystemTime(new Date(2026, 0, 5, 12));
    useFeatureVisitStore.getState().markVisited(['a', 'b']);
    jest.setSystemTime(new Date(2026, 0, 6, 12));
    useFeatureVisitStore.getState().markVisited(['b', 'c']);
    expect(useFeatureVisitStore.getState().visited).toEqual({ a: '2026-01-05', b: '2026-01-05', c: '2026-01-06' });
  });

  it('stores only id -> date string, never a count', () => {
    useFeatureVisitStore.getState().markVisited(['a', 'a', 'a']);
    const values = Object.values(useFeatureVisitStore.getState().visited);
    expect(values).toHaveLength(1);
    expect(values.every((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v))).toBe(true);
  });

  it('reset empties it', () => {
    useFeatureVisitStore.getState().markVisited(['a']);
    useFeatureVisitStore.getState().reset();
    expect(useFeatureVisitStore.getState().visited).toEqual({});
  });
});

describe('resolveVisited', () => {
  const r = (v: string | undefined) => resolveVisited(() => v);
  it('returns {} for absent, garbage, array and non-object JSON', () => {
    expect(r(undefined)).toEqual({});
    expect(r('{not json')).toEqual({});
    expect(r('[1,2]')).toEqual({});
    expect(r('"str"')).toEqual({});
    expect(r('42')).toEqual({});
    expect(r('null')).toEqual({});
  });
  it('drops non-string dates and keeps valid ones', () => {
    expect(r('{"a":"2026-01-02","b":3,"c":null,"d":{"x":1}}')).toEqual({ a: '2026-01-02' });
  });
});
