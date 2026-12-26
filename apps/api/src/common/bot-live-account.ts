import { PrismaService } from '../database/prisma.service';
import { LIVE_ACCOUNT } from './utils/account-state';

const SELECT = { id: true, name: true, currencyCode: true } as const;

/**
 * Where a bot link that points at an archived account should write instead: the user's default
 * account if it is live and writable, else their first such one. Null = leave the link alone
 * (the account is not archived, or there is nowhere else to go).
 */
export async function resolveLiveBotAccount(prisma: PrismaService, userId: string, accountId: string) {
  const current = await prisma.account.findUnique({ where: { id: accountId }, select: { archivedAt: true } });
  if (!current?.archivedAt) return null;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true } });
  const memberships = await prisma.accountMember.findMany({
    where: { userId, role: { not: 'viewer' }, account: { ...LIVE_ACCOUNT, isActive: true } },
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    select: { account: { select: SELECT } },
  });
  const preferred = memberships.find((m) => m.account.id === user?.defaultAccountId);
  return (preferred ?? memberships[0])?.account ?? null;
}
