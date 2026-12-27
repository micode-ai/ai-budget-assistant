import { splitArchived } from '@/utils/accountListCache';
import { parseSalePrice } from '../vehicleDisplay';

describe('archived vehicles and pets', () => {
  it('keeps archived rows out of what may be chosen', () => {
    const list = [{ id: 'a', archivedAt: null }, { id: 'b', archivedAt: '2026-12-01' }, { id: 'c' } as { id: string; archivedAt?: string }];
    const { active, archived } = splitArchived(list);
    expect(active.map((x) => x.id)).toEqual(['a', 'c']);
    expect(archived.map((x) => x.id)).toEqual(['b']);
  });

  it('reads the sale price field', () => {
    expect(parseSalePrice('')).toBeNull();
    expect(parseSalePrice('12 500,50')).toBe(12500.5);
    expect(parseSalePrice('0')).toBe(0);
    expect(parseSalePrice('-5')).toBeUndefined();
    expect(parseSalePrice('abc')).toBeUndefined();
  });
});
