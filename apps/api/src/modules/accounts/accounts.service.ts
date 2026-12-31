import { addCycle, type BillingCycle } from '../../common/utils/cash-flow-dates';
import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { dropAccountFromGrants } from '../oauth/oauth-grant-accounts.util';
import { AccountNoticeService } from './account-notice.service';
import { catalogKeyForName } from '../../common/utils/category-catalog';
import { getDefaultCategories } from './default-categories';
import { CreateAccountDto, UpdateAccountDto } from './dto';
import { PrismaClient } from '@prisma/client';

export const RESTORE_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const restoreCutoff = (now: Date) => new Date(now.getTime() - RESTORE_WINDOW_DAYS * DAY_MS);
/** An open ownership offer must not come back to life when the account is restored (ABA-1060). */
const NO_OWNERSHIP_OFFER = { pendingOwnerId: null, pendingOwnerRequestedAt: null };
const restorableUntil = (deletedAt: Date) => new Date(deletedAt.getTime() + RESTORE_WINDOW_DAYS * DAY_MS);

@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: CacheService,
    @Optional() private readonly notices?: AccountNoticeService,
  ) {}

  async create(userId: string, dto: CreateAccountDto) {
    if (dto.type === 'trip') {
      if (!dto.tripEndDate) {
        throw new BadRequestException('tripEndDate is required for trip accounts');
      }
    }

    // Validate account type limits
    if (dto.type === 'personal' || dto.type === 'business' || dto.type === 'investment') {
      const existing = await this.prisma.account.findFirst({
        where: { ownerId: userId, type: dto.type, isActive: true, archivedAt: null },
      });
      if (existing) {
        throw new ConflictException(
          `You already have a ${dto.type} account. Only one ${dto.type} account is allowed.`,
        );
      }
    }

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      const account = await tx.account.create({
        data: {
          name: dto.name,
          type: dto.type,
          currencyCode: dto.currencyCode || 'USD',
          ownerId: userId,
          icon: dto.icon,
          ...(dto.type === 'trip'
            ? {
                tripStartDate: dto.tripStartDate ? new Date(dto.tripStartDate) : new Date(),
                tripEndDate: new Date(dto.tripEndDate as string),
                tripStatus: 'active' as const,
              }
            : {}),
        },
      });

      await tx.accountMember.create({
        data: {
          accountId: account.id,
          userId,
          role: 'owner',
        },
      });

      // Seed default categories for every new account except `investment` —
      // portfolio-holdings-centric accounts have no use for a
      // Groceries/Alcohol/Household-style category set. Uses the creating
      // user's language, same field the first-account seed below reads.
      if (dto.type !== 'investment') {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { language: true },
        });
        await this.seedDefaultCategoriesForAccount(tx, account.id, user?.language ?? 'en');
      }

      return account;
    });
  }

  private async seedDefaultCategoriesForAccount(tx: PrismaClient, accountId: string, language: string) {
    const defaultCategories = getDefaultCategories(language);
    await tx.category.createMany({
      data: defaultCategories.map((cat) => ({
        accountId,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        type: cat.type ?? 'expense',
        // Seeded names come from the catalog, so the key is recoverable from
        // the name; this keeps getDefaultCategories' output shape unchanged.
        systemKey: catalogKeyForName(cat.name, cat.type ?? 'expense'),
      })),
    });
  }

  async findAllForUser(userId: string) {
    const memberships = await this.prisma.accountMember.findMany({
      where: {
        userId,
        account: {
          // Archived accounts have their own list (`findArchivedForUser`), so no picker has to skip them.
          archivedAt: null,
          OR: [
            { isActive: true },
            // Include archived trips even if isActive was set to false during archiving
            { type: 'trip', tripStatus: 'archived', deletedAt: null },
          ],
        },
      },
      include: {
        account: true,
      },
    });

    return memberships.map((m: typeof memberships[number]) => ({
      ...m.account,
      myRole: m.role,
    }));
  }

  async findOne(accountId: string, userId: string) {
    const membership = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId } },
      include: {
        account: {
          include: {
            members: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException('Account not found');
    }

    return {
      ...membership.account,
      myRole: membership.role,
    };
  }

  async update(accountId: string, userId: string, dto: UpdateAccountDto) {
    await this.validateAccess(accountId, userId, 'owner');
    await this.assertNotArchived(accountId);

    const updated = await this.prisma.account.update({
      where: { id: accountId },
      data: {
        name: dto.name,
        currencyCode: dto.currencyCode,
        icon: dto.icon,
        monthAnchorDay: dto.monthAnchorDay,
      },
    });
    if (dto.monthAnchorDay !== undefined && this.cache) {
      // Cached figures computed against the old month boundary: Safe-to-Spend
      // (`sts:{account}:{currency}`, safe-to-spend.service.ts) and the chat
      // summary (`uc:{account}`, user-context-builder.service.ts). Without this
      // a new anchor shows up only when they expire (ABA-793).
      void Promise.all([
        this.cache.delByPrefix(`sts:${accountId}:`),
        this.cache.del(`uc:${accountId}`),
      ]).catch(logFireAndForget(this.logger, 'AccountsService.update#bustMonthCaches'));
    }
    return updated;
  }

  /**
   * Marks or unmarks one expense category as a fixed cost for this account
   * (ABA-777). Editors may (it is a reading lens, not an account setting);
   * viewers may not. Only a live EXPENSE category this account can see — its
   * own or a global system one — is accepted.
   *
   * A device addresses a category by its own id until the server's id reaches
   * it (docs/wiki/features/category-id-resolution.md), so `categoryId` may be
   * the server PK or the clientId. Both spellings are added together and
   * removed together, so the app recognises the category whichever id its
   * expenses carry, and unmarking from either side really unmarks it.
   */
  async setCategoryFixed(accountId: string, userId: string, categoryId: string, fixed: boolean) {
    await this.validateAccess(accountId, userId, 'editor');
    await this.assertNotArchived(accountId);
    const category = await this.prisma.category.findFirst({
      where: {
        isDeleted: false,
        type: 'expense',
        AND: [
          { OR: [{ accountId }, { accountId: null }] },
          { OR: [{ id: categoryId }, { clientId: categoryId }] },
        ],
      },
      select: { id: true, clientId: true },
    });
    if (!category) throw new NotFoundException('Category not found');

    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { fixedCategoryIds: true },
    });
    const spellings = [...new Set([categoryId, category.id, category.clientId].filter((v): v is string => !!v))];
    const current = account?.fixedCategoryIds ?? [];
    const fixedCategoryIds = fixed
      ? [...current, ...spellings.filter((id) => !current.includes(id))]
      : current.filter((id) => !spellings.includes(id));
    await this.prisma.account.update({ where: { id: accountId }, data: { fixedCategoryIds } });
    return { fixedCategoryIds };
  }

  async remove(accountId: string, userId: string) {
    await this.validateAccess(accountId, userId, 'owner');

    // Check if this is the user's default account
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { defaultAccountId: true },
    });

    if (user?.defaultAccountId === accountId) {
      throw new BadRequestException('Cannot delete your default account. Set a different default first.');
    }

    const deletedAt = new Date();
    const deleted = await this.prisma.$transaction(async (tx) => {
      // `deletedAt: null` keeps a repeated delete from restarting the restore window.
      const { count } = await tx.account.updateMany({
        where: { id: accountId, deletedAt: null },
        data: { isActive: false, deletedAt, ...NO_OWNERSHIP_OFFER },
      });
      await dropAccountFromGrants(tx, accountId);
      return count > 0;
    });

    // Members are told once: a repeated delete changes nothing and sends nothing.
    if (deleted && this.notices) {
      void this.notices
        .notify('deleted', accountId, userId, restorableUntil(deletedAt))
        .catch(logFireAndForget(this.logger, 'AccountsService.remove#notify'));
    }

    return { success: true };
  }

  /** Accounts the caller owns that can still be restored, newest deletion first. */
  async findDeletedForUser(userId: string, now = new Date()) {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, role: 'owner', account: { deletedAt: { gte: restoreCutoff(now) } } },
      include: { account: true },
      orderBy: { account: { deletedAt: 'desc' } },
    });

    return memberships.map(({ account }: (typeof memberships)[number]) => {
      const deletedAt = account.deletedAt as Date;
      const until = restorableUntil(deletedAt);
      return {
        id: account.id,
        name: account.name,
        type: account.type,
        icon: account.icon,
        currencyCode: account.currencyCode,
        deletedAt: deletedAt.toISOString(),
        restorableUntil: until.toISOString(),
        daysLeft: Math.max(1, Math.ceil((until.getTime() - now.getTime()) / DAY_MS)),
      };
    });
  }

  /**
   * Accounts deleted by someone else that the caller is still a member of. Lets the app explain
   * why an account vanished from its list; carries no account data beyond the name.
   */
  async findRemovedForMember(userId: string, now = new Date()) {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, role: { not: 'owner' }, account: { deletedAt: { gte: restoreCutoff(now) } } },
      select: {
        account: {
          select: { id: true, name: true, deletedAt: true, owner: { select: { name: true } } },
        },
      },
    });

    return memberships.map(({ account }: (typeof memberships)[number]) => ({
      id: account.id,
      name: account.name,
      ownerName: account.owner.name,
      restorableUntil: restorableUntil(account.deletedAt as Date).toISOString(),
    }));
  }

  /** Undoes `remove`. Memberships were never touched; connected-app grants stay revoked. */
  async restore(accountId: string, userId: string, now = new Date()) {
    await this.validateAccess(accountId, userId, 'owner');

    const account = await this.prisma.account.findFirst({
      where: { id: accountId, deletedAt: { gte: restoreCutoff(now) } },
      select: { type: true, ownerId: true },
    });
    if (!account) {
      throw new NotFoundException('This account can no longer be restored');
    }

    // The same one-per-type rule `create` applies, against the account's owner.
    if (account.type === 'personal' || account.type === 'business' || account.type === 'investment') {
      const existing = await this.prisma.account.findFirst({
        where: { ownerId: account.ownerId, type: account.type, isActive: true, archivedAt: null },
      });
      if (existing) {
        throw new ConflictException(
          `You already have a ${account.type} account. Only one ${account.type} account is allowed.`,
        );
      }
    }

    const restored = await this.prisma.account.update({
      where: { id: accountId },
      // A restored account comes back live: the limit and type rules above were checked for that.
      data: { isActive: true, deletedAt: null, archivedAt: null },
    });
    if (this.notices) {
      void this.notices
        .notify('restored', accountId, userId)
        .catch(logFireAndForget(this.logger, 'AccountsService.restore#notify'));
    }
    return restored;
  }

  // ---- Archive (a finished account: read-only and out of every picker, reversible) ----

  async archive(accountId: string, userId: string) {
    await this.validateAccess(accountId, userId, 'owner');

    const account = await this.prisma.account.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { type: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (account.type === 'trip') {
      throw new BadRequestException('A trip is closed with "Archive trip"');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { defaultAccountId: true },
    });
    if (user?.defaultAccountId === accountId) {
      throw new BadRequestException('Cannot archive your default account. Set a different default first.');
    }

    // `archivedAt: null` keeps a repeated tap from re-dating the archive and re-sending notices.
    const { count } = await this.prisma.account.updateMany({
      where: { id: accountId, ...LIVE_ACCOUNT },
      data: { archivedAt: new Date(), ...NO_OWNERSHIP_OFFER },
    });
    if (count > 0) this.sendNotice('archived', accountId, userId);
    return { success: true };
  }

  async unarchive(accountId: string, userId: string, now = new Date()) {
    await this.validateAccess(accountId, userId, 'owner');

    const account = await this.prisma.account.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { type: true, ownerId: true, archivedAt: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (!account.archivedAt) return { success: true };

    if (account.type === 'personal' || account.type === 'business' || account.type === 'investment') {
      const existing = await this.prisma.account.findFirst({
        where: { ownerId: account.ownerId, type: account.type, isActive: true, archivedAt: null },
      });
      if (existing) {
        throw new ConflictException(
          `You already have a ${account.type} account. Only one ${account.type} account is allowed.`,
        );
      }
    }

    // Renewals that fell due while it was archived are skipped, not charged in one burst.
    await this.skipMissedRenewals(accountId, now);
    await this.prisma.account.update({ where: { id: accountId }, data: { archivedAt: null } });
    this.sendNotice('unarchived', accountId, userId);
    return { success: true };
  }

  async findArchivedForUser(userId: string) {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, account: { archivedAt: { not: null }, deletedAt: null } },
      include: { account: true },
      orderBy: { account: { archivedAt: 'desc' } },
    });
    return memberships.map((m: (typeof memberships)[number]) => ({ ...m.account, myRole: m.role }));
  }

  private async skipMissedRenewals(accountId: string, now: Date) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const overdue = await this.prisma.userSubscription.findMany({
      where: { accountId, isActive: true, nextRenewalDate: { lt: today } },
      select: { id: true, nextRenewalDate: true, renewalDay: true, billingCycle: true },
    });
    for (const sub of overdue) {
      let next = new Date(sub.nextRenewalDate);
      const renewalDay = sub.renewalDay ?? next.getDate();
      while (next < today) next = addCycle(next, sub.billingCycle as BillingCycle, renewalDay);
      await this.prisma.userSubscription.update({ where: { id: sub.id }, data: { nextRenewalDate: next, renewalDay: sub.billingCycle === 'weekly' ? null : renewalDay } });
    }
  }

  private async assertNotArchived(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { archivedAt: true },
    });
    if (account?.archivedAt) {
      throw new ForbiddenException({ code: 'ACCOUNT_ARCHIVED', message: 'This account is archived' });
    }
  }

  private sendNotice(event: 'archived' | 'unarchived', accountId: string, actorId: string) {
    void this.notices
      ?.notify(event, accountId, actorId)
      .catch(logFireAndForget(this.logger, `AccountsService.${event}#notify`));
  }

  async validateAccess(
    accountId: string,
    userId: string,
    requiredRole?: 'owner' | 'editor' | 'viewer',
  ) {
    const membership = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId } },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this account');
    }

    if (requiredRole) {
      const roleHierarchy = { owner: 3, editor: 2, viewer: 1 };
      if (roleHierarchy[membership.role as keyof typeof roleHierarchy] < roleHierarchy[requiredRole]) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    return membership;
  }

  // ---- Trip lifecycle ----

  async archiveTrip(accountId: string, userId: string, force?: boolean) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, ownerId: userId },
    });
    if (!account) {
      throw new ForbiddenException('Only the trip owner can archive it');
    }

    if (!force) {
      const unconfirmed = await this.prisma.settleUpTransaction.count({
        where: { accountId, status: 'pending' },
      });
      if (unconfirmed > 0) {
        throw new BadRequestException(
          'There are unconfirmed settle-up transactions — pass force to archive anyway',
        );
      }
    }

    return this.prisma.account.update({
      where: { id: accountId },
      data: { tripStatus: 'archived' },
    });
  }

  // ---- Helper for auto-creating default account ----

  async createDefaultAccount(userId: string, currencyCode: string, language = 'en') {
    return this.prisma.$transaction(async (tx: PrismaClient) => {
      const account = await tx.account.create({
        data: {
          name: 'Personal',
          type: 'personal',
          currencyCode,
          ownerId: userId,
        },
      });

      await tx.accountMember.create({
        data: {
          accountId: account.id,
          userId,
          role: 'owner',
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { defaultAccountId: account.id },
      });

      // Seed default categories for the new account (localized)
      await this.seedDefaultCategoriesForAccount(tx, account.id, language);

      return account;
    });
  }
}
