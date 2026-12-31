import { joinErrorMessage } from '../joinError';

const t = (k: string) => k;

describe('joinErrorMessage', () => {
  it('words a full account in the reader\'s language', () => {
    expect(joinErrorMessage(Object.assign(new Error('x'), { code: 'MEMBER_LIMIT' }), t)).toBe('accounts.memberLimitJoin');
  });
  it('keeps any other message, and falls back for a non-error', () => {
    expect(joinErrorMessage(new Error('expired'), t)).toBe('expired');
    expect(joinErrorMessage(null, t)).toBe('errors.unknown');
  });
});
