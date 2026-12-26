import { resolveLiveBotAccount } from './bot-live-account';

describe('resolveLiveBotAccount', () => {
  const make = (archivedAt: Date | null, defaultAccountId: string, ids: string[]) => ({
    account: { findUnique: jest.fn().mockResolvedValue({ archivedAt }) },
    user: { findUnique: jest.fn().mockResolvedValue({ defaultAccountId }) },
    accountMember: { findMany: jest.fn().mockResolvedValue(ids.map((id) => ({ account: { id } }))) },
  });

  it('leaves a live link alone', async () => {
    const prisma = make(null, 'a2', ['a2']);
    expect(await resolveLiveBotAccount(prisma as any, 'u1', 'a1')).toBeNull();
    expect(prisma.accountMember.findMany).not.toHaveBeenCalled();
  });

  it('moves an archived link to the default account, else the first live one', async () => {
    expect(await resolveLiveBotAccount(make(new Date(), 'a3', ['a2', 'a3']) as any, 'u1', 'a1')).toEqual({ id: 'a3' });
    expect(await resolveLiveBotAccount(make(new Date(), 'gone', ['a2', 'a3']) as any, 'u1', 'a1')).toEqual({ id: 'a2' });
    expect(await resolveLiveBotAccount(make(new Date(), 'a1', []) as any, 'u1', 'a1')).toBeNull();
  });
});
