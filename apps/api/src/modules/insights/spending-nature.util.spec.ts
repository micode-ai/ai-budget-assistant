import { resolveSpendingNature, essentialPct, type NatureCategory } from './spending-nature.util';

const c = (id: string, o: Partial<NatureCategory> = {}): NatureCategory => ({ id, parentId: null, systemKey: null, spendingNature: null, ...o });
const index = (...cs: NatureCategory[]) => new Map(cs.map((x) => [x.id, x]));

describe('resolveSpendingNature', () => {
  it('own value beats the seeded default', () => {
    const g = c('g', { systemKey: 'groceries', spendingNature: 'flexible' });
    expect(resolveSpendingNature(g, index(g))).toEqual({ nature: 'flexible', source: 'user' });
  });
  it('falls back to the seeded default', () => {
    const g = c('g', { systemKey: 'groceries' });
    expect(resolveSpendingNature(g, index(g))).toEqual({ nature: 'essential', source: 'default' });
  });
  it('a child inherits from its parent', () => {
    const p = c('p', { spendingNature: 'flexible' });
    const k = c('k', { parentId: 'p' });
    expect(resolveSpendingNature(k, index(p, k))).toEqual({ nature: 'flexible', source: 'inherited' });
  });
  it('a child own value wins over the parent', () => {
    const p = c('p', { spendingNature: 'flexible' });
    const k = c('k', { parentId: 'p', spendingNature: 'essential' });
    expect(resolveSpendingNature(k, index(p, k)).nature).toBe('essential');
  });
  it('is none when nothing applies and survives a parent cycle', () => {
    const a = c('a', { parentId: 'b' });
    const b = c('b', { parentId: 'a' });
    expect(resolveSpendingNature(a, index(a, b))).toEqual({ nature: null, source: 'none' });
    expect(resolveSpendingNature(undefined, index())).toEqual({ nature: null, source: 'none' });
  });
  it('ignores an unknown stored value', () => {
    const x = c('x', { spendingNature: 'wasteful' });
    expect(resolveSpendingNature(x, index(x)).nature).toBeNull();
  });
});

describe('essentialPct', () => {
  it('excludes unsorted and is null on zero', () => {
    expect(essentialPct(62, 38)).toBe(62);
    expect(essentialPct(0, 0)).toBeNull();
  });
});
