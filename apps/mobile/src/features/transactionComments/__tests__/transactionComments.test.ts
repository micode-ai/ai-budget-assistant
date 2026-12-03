import {
  COUNTS_BATCH_LIMIT,
  canSendComment,
  commentEntityRef,
  commentPushRoute,
  commentTime,
  commentsAvailable,
  countRequestIds,
} from '../transactionComments';

describe('commentsAvailable', () => {
  it('is hidden on a personal account', () => {
    expect(commentsAvailable('personal', 0)).toBe(false);
  });
  it('shows on shared, trip and business accounts that are not encrypted', () => {
    expect(commentsAvailable('shared', 0)).toBe(true);
    expect(commentsAvailable('trip', 0)).toBe(true);
    expect(commentsAvailable('business', 0)).toBe(true);
  });
  it('is hidden on an encrypted account', () => {
    expect(commentsAvailable('shared', 1)).toBe(false);
    expect(commentsAvailable('shared', 2)).toBe(false);
  });
  it('stays hidden while the encryption tier is unknown', () => {
    expect(commentsAvailable('shared', null)).toBe(false);
  });
  it('is hidden with no account', () => {
    expect(commentsAvailable(undefined, 0)).toBe(false);
  });
});

describe('commentEntityRef', () => {
  it('prefers the server PK', () => {
    expect(commentEntityRef({ id: 'local', serverId: 'srv' })).toBe('srv');
  });
  it('falls back to the local id (the clientId)', () => {
    expect(commentEntityRef({ id: 'local' })).toBe('local');
  });
});

describe('countRequestIds', () => {
  it('sends the same ref the detail screen uses, deduped', () => {
    expect(
      countRequestIds([{ id: 'a', serverId: 's1' }, { id: 'b' }, { id: 'c', serverId: 's1' }]),
    ).toEqual(['s1', 'b']);
  });
  it('caps at the server limit', () => {
    const items = Array.from({ length: COUNTS_BATCH_LIMIT + 50 }, (_, i) => ({ id: `x${i}`, serverId: `s${i}` }));
    expect(countRequestIds(items)).toHaveLength(COUNTS_BATCH_LIMIT);
  });
});

describe('commentTime', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  it('under a minute is just now', () => {
    expect(commentTime('2026-12-03T11:59:30Z', now)).toEqual({ kind: 'justNow' });
  });
  it('a future time (clock skew) is just now', () => {
    expect(commentTime('2026-12-03T12:05:00Z', now)).toEqual({ kind: 'justNow' });
  });
  it('minutes under an hour', () => {
    expect(commentTime('2026-12-03T11:15:00Z', now)).toEqual({ kind: 'minutes', n: 45 });
  });
  it('hours under a day', () => {
    expect(commentTime('2026-12-02T13:00:00Z', now)).toEqual({ kind: 'hours', n: 23 });
  });
  it('a day or older is a date', () => {
    expect(commentTime('2026-12-02T11:00:00Z', now)).toEqual({ kind: 'date' });
  });
  it('an invalid date is just now rather than NaN', () => {
    expect(commentTime('not a date', now)).toEqual({ kind: 'justNow' });
  });
});

describe('canSendComment', () => {
  it('rejects blank text', () => {
    expect(canSendComment('   ')).toBe(false);
  });
  it('accepts text within the limit', () => {
    expect(canSendComment('What was this?')).toBe(true);
  });
  it('rejects text over the limit', () => {
    expect(canSendComment('x'.repeat(1001))).toBe(false);
  });
});

describe('commentPushRoute', () => {
  it('routes an expense comment to the expense detail with the thread open', () => {
    expect(
      commentPushRoute({
        transactionCommentEntityType: 'expense',
        transactionCommentEntityId: 'e1',
        accountId: 'acc',
      }),
    ).toEqual({ pathname: '/expense/[id]', params: { id: 'e1', openComments: '1' }, accountId: 'acc' });
  });
  it('routes an income comment to the income detail', () => {
    expect(
      commentPushRoute({ transactionCommentEntityType: 'income', transactionCommentEntityId: 'i1' }),
    ).toEqual({ pathname: '/income/[id]', params: { id: 'i1', openComments: '1' }, accountId: undefined });
  });
  it('is null for an ordinary shared_expense push', () => {
    expect(commentPushRoute({})).toBeNull();
  });
  it('is null for an unknown entity type or a missing id', () => {
    expect(commentPushRoute({ transactionCommentEntityType: 'debt', transactionCommentEntityId: 'x' })).toBeNull();
    expect(commentPushRoute({ transactionCommentEntityType: 'expense', transactionCommentEntityId: '' })).toBeNull();
  });
});
