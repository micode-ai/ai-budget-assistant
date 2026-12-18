import { buildMonthMovers } from '../monthMovers';

const flat = () => null;
const m = (e: [string, number][]) => new Map<string | null, number>(e);

describe('buildMonthMovers', () => {
  it('splits increases and decreases, biggest first, with shares of each direction', () => {
    const r = buildMonthMovers(
      m([['food', 600], ['fuel', 100], ['fun', 50], ['gifts', 10]]),
      m([['food', 400], ['fuel', 300], ['fun', 40], ['travel', 100]]),
      flat,
    );
    expect(r.increases.map((x) => x.categoryId)).toEqual(['food', 'fun', 'gifts']);
    expect(r.increases[0]).toMatchObject({ categoryId: 'food', delta: 200 });
    expect(r.increases[0].share).toBeCloseTo(200 / 220);
    expect(r.decreases.map((x) => x.categoryId)).toEqual(['fuel', 'travel']);
    expect(r.decreases[0].share).toBeCloseTo(200 / 300);
    expect(r.totalDelta).toBe(760 - 840);
  });

  it('keeps a category that stopped and one that is new', () => {
    const r = buildMonthMovers(m([['new', 30]]), m([['old', 50]]), flat);
    expect(r.increases).toEqual([{ categoryId: 'new', current: 30, previous: 0, delta: 30, share: 1 }]);
    expect(r.decreases).toEqual([{ categoryId: 'old', current: 0, previous: 50, delta: -50, share: 1 }]);
  });

  it('rolls subcategories into their parent and drops zero deltas', () => {
    const parentOf = (id: string) => (id === 'bread' || id === 'milk' ? 'food' : null);
    const r = buildMonthMovers(m([['bread', 30], ['milk', 20], ['same', 5]]), m([['food', 40], ['same', 5]]), parentOf);
    expect(r.increases).toHaveLength(1);
    expect(r.increases[0]).toMatchObject({ categoryId: 'food', delta: 10 });
    expect(r.decreases).toEqual([]);
  });

  it('honours the limit', () => {
    const cur = m([['a', 10], ['b', 20], ['c', 30], ['d', 40]]);
    const r = buildMonthMovers(cur, m([]), flat, 2);
    expect(r.increases.map((x) => x.categoryId)).toEqual(['d', 'c']);
  });
});
