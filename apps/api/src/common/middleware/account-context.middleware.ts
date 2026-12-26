import { LIVE_ACCOUNT } from '../utils/account-state';
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedRequest } from '../types';

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class AccountContextGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!req.user?.id) {
      return true; // Let JwtAuthGuard handle unauthenticated requests
    }

    // Read account ID from header or fall back to user's default
    let accountId = req.headers['x-account-id'] as string;

    if (!accountId) {
      accountId = req.user.defaultAccountId || '';
    }

    if (!accountId) {
      throw new ForbiddenException('No account context available');
    }

    // Validate membership
    const include = { account: { select: { monthAnchorDay: true, deletedAt: true, archivedAt: true } } };
    let membership = await this.prisma.accountMember.findUnique({
      where: {
        accountId_userId: { accountId, userId: req.user.id },
      },
      include,
    });

    if (!membership) {
      throw new ForbiddenException('Not a member of this account');
    }

    // A deleted account is closed to reads and writes until the owner restores it; an archived one
    // is read-only. A member whose DEFAULT account it was sends no header and must not be locked
    // out of the others, so an implicit account that is either falls back to a live one.
    const hasHeader = !!req.headers['x-account-id'];
    const deleted = !!membership.account?.deletedAt;
    if (deleted || (membership.account?.archivedAt && !hasHeader)) {
      const fallback = hasHeader
        ? null
        : await this.prisma.accountMember.findFirst({
            where: { userId: req.user.id, account: { ...LIVE_ACCOUNT, isActive: true } },
            // Own accounts first (enum order is owner, editor, viewer), then the oldest.
            orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
            include,
          });
      if (fallback) {
        membership = fallback;
        accountId = fallback.accountId;
      } else if (deleted) {
        throw new ForbiddenException({ code: 'ACCOUNT_DELETED', message: 'This account was deleted' });
      }
    }

    if (membership.account?.archivedAt && !READ_METHODS.includes(req.method)) {
      throw new ForbiddenException({ code: 'ACCOUNT_ARCHIVED', message: 'This account is archived' });
    }

    req.accountId = accountId;
    req.accountRole = membership.role as 'owner' | 'editor' | 'viewer';
    // One indexed-FK join for one small column, so no service has to fetch the
    // anchor itself. Crons have no request and read it from the account row.
    req.monthAnchorDay = membership.account?.monthAnchorDay ?? null;

    return true;
  }
}
