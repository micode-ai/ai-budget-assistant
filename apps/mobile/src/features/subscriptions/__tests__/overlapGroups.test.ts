import { findOverlapGroups, guessOverlapCategory } from '../overlapGroups';

const sub = (id: string, name: string, eq = 10, cur = 'EUR', isActive = true) =>
  ({ id, name, monthlyEquivalent: eq, currencyCode: cur, isActive }) as any;

describe('overlapGroups', () => {
  it('guesses categories from names', () => {
    expect(guessOverlapCategory('Netflix Premium')).toBe('video');
    expect(guessOverlapCategory('Spotify')).toBe('music');
    expect(guessOverlapCategory('Siłownia Fit')).toBe('fitness');
    expect(guessOverlapCategory('Rent')).toBeNull();
  });
  it('flags two active services of one category with the combined cost', () => {
    const g = findOverlapGroups([sub('1', 'Netflix', 12), sub('2', 'Disney+', 9), sub('3', 'Spotify')], new Set());
    expect(g).toHaveLength(1);
    expect(g[0].category).toBe('video');
    expect(g[0].monthlyTotal).toBe(21);
  });
  it('ignores inactive rows and singletons', () => {
    expect(findOverlapGroups([sub('1', 'Netflix'), sub('2', 'HBO Max', 5, 'EUR', false)], new Set())).toEqual([]);
  });
  it('omits dismissed groups but re-surfaces when a member is added', () => {
    const base = [sub('1', 'Netflix'), sub('2', 'Disney+')];
    const [g] = findOverlapGroups(base, new Set());
    expect(findOverlapGroups(base, new Set([g.key]))).toEqual([]);
    expect(findOverlapGroups([...base, sub('3', 'Hulu')], new Set([g.key]))).toHaveLength(1);
  });
  it('does not sum mixed currencies', () => {
    const [g] = findOverlapGroups([sub('1', 'Spotify', 10, 'EUR'), sub('2', 'Tidal', 40, 'PLN')], new Set());
    expect(g.monthlyTotal).toBeNull();
  });
});
