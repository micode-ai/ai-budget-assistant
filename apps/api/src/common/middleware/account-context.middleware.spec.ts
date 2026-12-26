import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AccountContextGuard } from './account-context.middleware';

const ctxFor = (req: any): ExecutionContext =>
  ({ switchToHttp: () => ({ getRequest: () => req }) }) as ExecutionContext;

describe('AccountContextGuard', () => {
  const makeGuard = (membership: any) => {
    const prisma = { accountMember: { findUnique: jest.fn().mockResolvedValue(membership) } };
    return { guard: new AccountContextGuard(prisma as any), prisma };
  };

  it('puts the account anchor on the request', async () => {
    const { guard } = makeGuard({ role: 'owner', account: { monthAnchorDay: 10 } });
    const req: any = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };

    await guard.canActivate(ctxFor(req));

    expect(req.accountId).toBe('a1');
    expect(req.accountRole).toBe('owner');
    expect(req.monthAnchorDay).toBe(10);
  });

  it('exposes null when the account uses the calendar month', async () => {
    const { guard } = makeGuard({ role: 'editor', account: { monthAnchorDay: null } });
    const req: any = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };

    await guard.canActivate(ctxFor(req));

    expect(req.monthAnchorDay).toBeNull();
  });

  describe('deleted account', () => {
    const deleted = { role: 'editor', accountId: 'a1', account: { deletedAt: new Date() } };

    it('refuses the account named in the header', async () => {
      const { guard } = makeGuard(deleted);
      const req: any = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };

      await expect(guard.canActivate(ctxFor(req))).rejects.toMatchObject({
        response: { code: 'ACCOUNT_DELETED' },
      });
    });

    it('falls back to a live membership when the deleted one is only the default', async () => {
      const { guard, prisma } = makeGuard(deleted);
      (prisma.accountMember as any).findFirst = jest
        .fn()
        .mockResolvedValue({ role: 'owner', accountId: 'a2', account: { deletedAt: null } });
      const req: any = { user: { id: 'u1', defaultAccountId: 'a1' }, headers: {} };

      await guard.canActivate(ctxFor(req));

      expect(req.accountId).toBe('a2');
      expect(req.accountRole).toBe('owner');
    });
  });

  describe('archived account', () => {
    const archived = { role: 'owner', accountId: 'a1', account: { archivedAt: new Date() } };
    const headers = { 'x-account-id': 'a1' };

    it('is readable', async () => {
      const { guard } = makeGuard(archived);
      const req: any = { user: { id: 'u1' }, method: 'GET', headers };

      await expect(guard.canActivate(ctxFor(req))).resolves.toBe(true);
      expect(req.accountId).toBe('a1');
    });

    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('refuses %s', async (method) => {
      const { guard } = makeGuard(archived);
      const req: any = { user: { id: 'u1' }, method, headers };

      await expect(guard.canActivate(ctxFor(req))).rejects.toMatchObject({ response: { code: 'ACCOUNT_ARCHIVED' } });
    });

    it('sends a write without a header to a live account', async () => {
      const { guard, prisma } = makeGuard(archived);
      (prisma.accountMember as any).findFirst = jest
        .fn()
        .mockResolvedValue({ role: 'owner', accountId: 'a2', account: {} });
      const req: any = { user: { id: 'u1', defaultAccountId: 'a1' }, method: 'POST', headers: {} };

      await guard.canActivate(ctxFor(req));

      expect(req.accountId).toBe('a2');
    });
  });

  it('still rejects non-members', async () => {
    const { guard } = makeGuard(null);
    const req: any = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };

    await expect(guard.canActivate(ctxFor(req))).rejects.toThrow(ForbiddenException);
  });
});
