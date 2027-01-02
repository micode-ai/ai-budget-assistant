import { accountListStatus, transactionsStatus } from '../loadStatus';

describe('transactionsStatus', () => {
  const start = { isWeb: true, pulled: false, hydrated: false, hydrating: false, attempted: false };

  it('web: loading before the first request, during it, and during a retry', () => {
    expect(transactionsStatus(start)).toBe('loading');
    expect(transactionsStatus({ ...start, hydrating: true })).toBe('loading');
    expect(transactionsStatus({ ...start, attempted: true, hydrating: true })).toBe('loading');
  });

  it('web: a finished cycle without an answer is a failure, not an empty account', () => {
    expect(transactionsStatus({ ...start, hydrated: true, attempted: true })).toBe('failed');
  });

  it('web: stays ready while the data is refreshed', () => {
    expect(transactionsStatus({ ...start, pulled: true, hydrating: true })).toBe('ready');
  });

  it('native: the local read is the answer, so it is never "failed"', () => {
    const native = { ...start, isWeb: false };
    expect(transactionsStatus(native)).toBe('loading');
    expect(transactionsStatus({ ...native, hydrated: true })).toBe('ready');
    expect(transactionsStatus({ ...native, attempted: true })).toBe('ready');
  });
});

describe('accountListStatus', () => {
  const s = { currentAccountId: 'a', loadedAccountId: null, errorAccountId: null };
  it('counts only an answer or an error of the current account', () => {
    expect(accountListStatus({ ...s, currentAccountId: null })).toBe('loading');
    expect(accountListStatus(s)).toBe('loading');
    expect(accountListStatus({ ...s, loadedAccountId: 'b', errorAccountId: 'b' })).toBe('loading');
    expect(accountListStatus({ ...s, loadedAccountId: 'a' })).toBe('ready');
    expect(accountListStatus({ ...s, errorAccountId: 'a' })).toBe('failed');
  });
});
