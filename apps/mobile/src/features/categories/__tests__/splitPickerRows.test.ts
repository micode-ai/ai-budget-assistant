import { splitPickerRows, withSelectedCategory } from '../frequentCategories';

const ranked = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

describe('splitPickerRows', () => {
  it('puts the most used categories at the left of both rows', () => {
    expect(splitPickerRows(ranked, ranked)).toEqual([['a', 'c', 'e', 'g'], ['b', 'd', 'f', 'h']]);
  });
  it('keeps every chip in its row when a category from outside is selected', () => {
    const ids = withSelectedCategory(ranked, new Set([...ranked, 'x']), 'x');
    expect(splitPickerRows(ids, ranked)).toEqual([['a', 'c', 'e', 'g'], ['x', 'b', 'd', 'f']]);
  });
  it('leaves the second row empty for a single category', () => {
    expect(splitPickerRows(['a'], ['a'])).toEqual([['a'], []]);
  });
});
