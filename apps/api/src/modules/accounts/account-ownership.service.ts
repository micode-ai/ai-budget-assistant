import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { OwnershipTransferSummary } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { accountLimitFor } from '../subscriptions/guards/account-limit.guard';
import { NotificationsService } from '../notifications/notifications.service';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import { AccountsService } from './accounts.service';
import { ownershipCopy, OwnershipEvent } from './account-ownership-i18n';

const OFFER_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const NO_OFFER = { pendingOwnerId: null, pendingOwnerRequestedAt: null };
/** The types `create` allows only one of per owner. */
const ONE_PER_OWNER: ReadonlySet<string> = new Set(['personal', 'business', 'investment']);

const notAllowed = (message: string) => new BadRequestException({ code: 'TRANSFER_NOT_ALLOWED', message });
const gone = () => new ConflictException({ code: 'TRANSFER_GONE', message: 'This offer is no longer open' });

/**
 * Hands an account over to another member. The owner offers, the recipient accepts; nothing
 * moves before that. Every method acts on the account in the PATH, so it checks membership of
 * that account itself (ABA-807).
 */
@Injectable()
export class AccountOwnershipService {
  private readonly logger = new Logger(AccountOwnershipService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
    private readonly subscriptions: SubscriptionsService,
    @Optional() private readonly notifications?: NotificationsService,
    @Optional() private readonly feed?: FamilyFeedService,
  ) {}

  /** Live offers where the caller is the owner or the recipient. */
  async listForUser(userId: string, now = new Date()): Promise<OwnershipTransferSummary[]> {
    const rows = await this.prisma.account.findMany({
      where: {
        OR: [{ ownerId: userId }, { pendingOwnerId: userId }],
        pendingOwnerId: { not: null },
        pendingOwnerRequestedAt: { gt: new Date(now.getTime() - OFFER_TTL_MS) },
        deletedAt: null,
        archivedAt: null,
        members: { some: { userId } },
      },
      include: { owner: { select: { name: true } } },
    });
    if (rows.length === 0) return [];

    const recipients = await this.prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.pendingOwnerId as string) } },
      select: { id: true, name: true },
    });
    const names = new Map(recipients.map((u) => [u.id, u.name]));

    return rows.map((r) => ({
      accountId: r.id,
      accountName: r.name,
      fromUserId: r.ownerId,
      fromUserName: r.owner.name,
      toUserId: r.pendingOwnerId as string,
      toUserName: names.get(r.pendingOwnerId as string) ?? '',
      expiresAt: new Date((r.pendingOwnerRequestedAt as Date).getTime() + OFFER_TTL_MS).toISOString(),
    }));
  }

  async offer(accountId: string, userId: string, memberId: string, now = new Date()) {
    await this.accountsService.validateAccess(accountId, userId, 'owner');
    const account = await this.loadOpenAccount(accountId);

    const member = await this.prisma.accountMember.findFirst({
      where: { id: memberId, accountId },
      select: { userId: true, user: { select: { isActive: true } } },
    });
    if (!member) throw new NotFoundException('Member not found');
    if (member.userId === userId) throw notAllowed('You already own this account');
    if (!member.user.isActive) throw notAllowed('This member can no longer sign in');
    await this.assertHoldsKey(account, accountId, member.userId);

    // A new offer replaces the previous one. Conditional: ownership may have moved, or the
    // member may have been removed, since the reads above.
    const { count } = await this.prisma.account.updateMany({
      where: { id: accountId, ownerId: userId, members: { some: { userId: member.userId } } },
      data: { pendingOwnerId: member.userId, pendingOwnerRequestedAt: now },
    });
    if (count === 0) throw gone();
    this.push('offer', member.userId, accountId, account.name, await this.nameOf(userId));
    return { success: true };
  }

  /** The owner cancels, or the recipient declines. */
  async withdraw(accountId: string, userId: string) {
    await this.accountsService.validateAccess(accountId, userId);
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { name: true, ownerId: true, pendingOwnerId: true },
    });
    // Already accepted, declined or cancelled: say so, or a late cancel reads as a success.
    if (!account?.pendingOwnerId) throw gone();

    const declining = account.pendingOwnerId === userId;
    if (!declining && account.ownerId !== userId) {
      throw new ForbiddenException('Insufficient permissions');
    }

    const { count } = await this.prisma.account.updateMany({
      where: { id: accountId, pendingOwnerId: account.pendingOwnerId },
      data: NO_OFFER,
    });
    if (count === 0) throw gone();
    if (declining) {
      this.push('declined', account.ownerId, accountId, account.name, await this.nameOf(userId));
    }
    return { success: true };
  }

  async accept(accountId: string, userId: string, now = new Date()) {
    await this.accountsService.validateAccess(accountId, userId);
    const account = await this.loadOpenAccount(accountId);
    const requestedAt = account.pendingOwnerRequestedAt;
    if (account.pendingOwnerId !== userId || !requestedAt || now.getTime() - requestedAt.getTime() >= OFFER_TTL_MS) {
      throw gone();
    }
    await this.assertHoldsKey(account, accountId, userId);
    await this.assertRoomFor(userId, account.type);

    const oldOwnerId = account.ownerId;
    await this.prisma.$transaction(async (tx) => {
      // Conditional, so a cancel or a second accept that got there first wins.
      const { count } = await tx.account.updateMany({
        where: { id: accountId, ownerId: oldOwnerId, pendingOwnerId: userId, deletedAt: null, archivedAt: null },
        data: { ownerId: userId, ...NO_OFFER },
      });
      if (count === 0) throw gone();
      await tx.accountMember.updateMany({ where: { accountId, role: 'owner' }, data: { role: 'editor' } });
      const promoted = await tx.accountMember.updateMany({ where: { accountId, userId }, data: { role: 'owner' } });
      // Removed or left in the meantime: roll back rather than leave the account without an owner.
      if (promoted.count === 0) throw gone();
      // The previous owner's group shares stop flowing into the account: only its owner may point a
      // budget mirror at a shared account (ABA-660). Rows already there stay.
      await tx.expenseGroupMember.updateMany({
        where: { userId: oldOwnerId, budgetAccountId: accountId },
        data: { budgetMirrorFrom: null },
      });
    });

    const newOwnerName = await this.nameOf(userId);
    void this.feed
      ?.recordEvent(accountId, oldOwnerId, 'OWNERSHIP_TRANSFERRED', accountId, {
        amount: 0,
        currency: account.currencyCode,
        title: newOwnerName,
      })
      .catch(logFireAndForget(this.logger, 'AccountOwnershipService.accept#feed'));
    for (const recipient of [oldOwnerId, userId]) {
      this.push('transferred', recipient, accountId, account.name, newOwnerName);
    }
    return { success: true };
  }

  private async loadOpenAccount(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        name: true,
        type: true,
        currencyCode: true,
        ownerId: true,
        deletedAt: true,
        archivedAt: true,
        encryptionEnabled: true,
        pendingOwnerId: true,
        pendingOwnerRequestedAt: true,
      },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (account.deletedAt || account.archivedAt) throw notAllowed('This account is archived or deleted');
    if (account.type === 'personal') throw notAllowed('A personal account cannot be handed over');
    return account;
  }

  /** On an encrypted account only a member who holds the account key can manage it. */
  private async assertHoldsKey(account: { encryptionEnabled: boolean }, accountId: string, userId: string) {
    if (!account.encryptionEnabled) return;
    const key = await this.prisma.accountEncryptionKey.findUnique({
      where: { accountId_userId: { accountId, userId } },
      select: { userId: true },
    });
    if (!key) {
      throw new BadRequestException({
        code: 'TRANSFER_NEEDS_KEY',
        message: 'This member does not have the encryption key of this account yet',
      });
    }
  }

  /** The same plan and one-per-type rules creating an account applies, against the new owner. */
  private async assertRoomFor(userId: string, type: string) {
    const owned = { ownerId: userId, isActive: true, archivedAt: null };
    const { tier } = await this.subscriptions.getOrCreateSubscription(userId);
    const limit = accountLimitFor(tier);
    if ((await this.prisma.account.count({ where: owned })) >= limit) {
      throw new ConflictException({
        code: 'TRANSFER_ACCOUNT_LIMIT',
        message: `Account limit reached (${limit}). Upgrade your subscription or archive an account.`,
      });
    }
    if (ONE_PER_OWNER.has(type)) {
      const existing = await this.prisma.account.findFirst({
        where: { ...owned, type: type as 'business' | 'investment' },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException({
          code: 'TRANSFER_TYPE_TAKEN',
          message: `You already have a ${type} account. Only one ${type} account is allowed.`,
        });
      }
    }
  }

  private async nameOf(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    return user?.name ?? '';
  }

  private push(event: OwnershipEvent, recipientId: string, accountId: string, account: string, person: string) {
    void this.notifications
      ?.sendToUser(
        recipientId,
        (lang) => ownershipCopy(lang, event, { person, account }).title,
        (lang) => ownershipCopy(lang, event, { person, account }).body,
        { accountId },
        `account_ownership_${event}` as const,
      )
      .catch(logFireAndForget(this.logger, `AccountOwnershipService.${event}#push`));
  }
}
