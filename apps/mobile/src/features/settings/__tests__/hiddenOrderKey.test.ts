import { omitOrderKey, restoreOrderKey } from '../hiddenOrderKey';

describe('hiddenOrderKey (desktop widgets list hides all_features)', () => {
  it('omitOrderKey drops only the key', () => {
    expect(omitOrderKey(['a', 'x', 'b'], 'x')).toEqual(['a', 'b']);
    expect(omitOrderKey(['a', 'b'], 'x')).toEqual(['a', 'b']);
  });

  it('restoreOrderKey puts the hidden key back where it was, after a reorder of the rest', () => {
    expect(restoreOrderKey(['b', 'a', 'c'], ['a', 'x', 'b', 'c'], 'x')).toEqual(['b', 'x', 'a', 'c']);
  });

  it('keeps a key that was last at the end', () => {
    expect(restoreOrderKey(['c', 'b', 'a'], ['a', 'b', 'c', 'x'], 'x')).toEqual(['c', 'b', 'a', 'x']);
  });

  it('leaves the order alone when the key was not in it', () => {
    expect(restoreOrderKey(['b', 'a'], ['a', 'b'], 'x')).toEqual(['b', 'a']);
  });
});
