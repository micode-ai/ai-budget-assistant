import { clearListLoads, endListLoad, listLoadStatus, startListLoad, useListLoads } from '../listLoads';

const status = (accountId: string | null) => listLoadStatus(useListLoads.getState().tags, accountId);

describe('list loads', () => {
  beforeEach(clearListLoads);

  it('is loading until the first answer', () => {
    expect(status('a')).toBe('loading');
    startListLoad('tags', 'a');
    expect(status('a')).toBe('loading');
    endListLoad('tags', 'a', true);
    expect(status('a')).toBe('ready');
  });

  it('tells a failure from an empty list, and a retry from a failure', () => {
    startListLoad('tags', 'a');
    endListLoad('tags', 'a', false);
    expect(status('a')).toBe('failed');
    startListLoad('tags', 'a');
    expect(status('a')).toBe('loading');
  });

  it('keeps a known list through a refresh, even a failed one', () => {
    startListLoad('tags', 'a');
    endListLoad('tags', 'a', true);
    startListLoad('tags', 'a');
    expect(status('a')).toBe('ready');
    endListLoad('tags', 'a', false);
    expect(status('a')).toBe('ready');
  });

  it('never answers for another account, and ignores its late answer', () => {
    startListLoad('tags', 'a');
    startListLoad('tags', 'b');
    endListLoad('tags', 'a', true);
    expect(status('b')).toBe('loading');
    expect(status('a')).toBe('loading');
    expect(status(null)).toBe('loading');
  });

  it('does not count a load without an account', () => {
    startListLoad('tags', null);
    endListLoad('tags', null, true);
    expect(useListLoads.getState().tags).toBeUndefined();
  });
});
