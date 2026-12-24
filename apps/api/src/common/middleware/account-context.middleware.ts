import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthenticatedRequest } from '../types';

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
    const include = { account: { select: { monthAnchorDay: true, deletedAt: true } } };
    let membership = await this.prisma.accountMember.findUnique({
      where: {
        accountId_userId: { accountId, userId: req.user.id },
      },
      include,
    });

    if (!membership) {
      throw new ForbiddenException('Not a member of this account');
    }

    // A deleted account is closed to reads and writes until the owner restores it. A member whose
    // DEFAULT account it was sends no header and must not be locked out of the others.
    if (membership.account?.deletedAt) {
      const fallback = req.headers['x-account-id']
        ? null
        : await this.prisma.accountMember.findFirst({
            where: { userId: req.user.id, account: { deletedAt: null, isActive: true } },
            // Own accounts first (enum order is owner, editor, viewer), then the oldest.
            orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
            include,
          });
      if (!fallback) {
        throw new ForbiddenException({ code: 'ACCOUNT_DELETED', message: 'This account was deleted' });
      }
      membership = fallback;
      accountId = fallback.accountId;
    }

    req.accountId = accountId;
    req.accountRole = membership.role as 'owner' | 'editor' | 'viewer';
    // One indexed-FK join for one small column, so no service has to fetch the
    // anchor itself. Crons have no request and read it from the account row.
    req.monthAnchorDay = membership.account?.monthAnchorDay ?? null;

    return true;
  }
}
