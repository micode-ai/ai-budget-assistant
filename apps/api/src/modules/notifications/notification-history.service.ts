import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { UserNotificationListResponse } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';

export const HISTORY_RETENTION_DAYS = 60;
export const HISTORY_LIST_LIMIT = 100;

/**
 * Types that do not go into the history: the two logging nudges are noise, and anomaly alerts and
 * invitations already have their own tabs in the same inbox.
 */
const NOT_RECORDED: ReadonlySet<string> = new Set([
  'tracking_gap_reminder',
  'activation_nudge',
  'spending_anomaly',
  'account_invitation',
]);

/** Notices ABOUT losing an account: scoping them to it would hide them from their reader. */
const UNSCOPED_TYPES: ReadonlySet<string> = new Set([
  'account_deleted',
  'account_restored',
  'account_archived',
  'account_unarchived',
  'account_ownership_offer',
  'account_ownership_transferred',
  'account_ownership_declined',
]);

export interface HistoryEntry {
  type: string | null;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/**
 * Senders that retry while `sendToUser` returns false (a user with no push token always does), keyed
 * so that the retries stay one entry.
 */
export function historyDedupKey(type: string | null, data: Record<string, unknown>): string | null {
  if (type === 'budget_alert') {
    if (data.alertId) return `budget:${data.alertId}:${data.thresholdPercentage}`;
    if (data.capId) return `cap:${data.capId}:${data.period}:${data.thresholdPercentage}:${data.cap}`;
  }
  if (type === 'rate_watch_hit' && data.watchId) return `rate:${data.watchId}:${data.targetRate}`;
  return null;
}

/** The user's list of pushes: written by NotificationsService, read by the app's inbox. */
@Injectable()
export class NotificationHistoryService {
  private readonly logger = new Logger(NotificationHistoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: a lost history row must not cost the push. */
  async record(userId: string, entry: HistoryEntry): Promise<void> {
    const { type, title, body } = entry;
    if (type && NOT_RECORDED.has(type)) return;
    const data = entry.data ?? {};
    try {
      await this.prisma.userNotification.create({
        data: {
          userId,
          type,
          title,
          body,
          data: { ...data, ...(type ? { type } : {}) } as object,
          accountId: type && UNSCOPED_TYPES.has(type) ? null : await this.accountIdOf(userId, data),
          groupId: str(data.groupId),
          expenseId: str(data.expenseId),
          dedupKey: historyDedupKey(type, data),
        },
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002') return; // a retry of the same alert
      this.logger.warn(`Could not record notification for user ${userId}: ${(err as Error).message}`);
    }
  }

  /** The account the text is about, so it disappears with the reader's access to it. */
  private async accountIdOf(userId: string, data: Record<string, unknown>): Promise<string | null> {
    const direct = str(data.accountId);
    if (direct) return direct;

    const select = { accountId: true };
    const by = (key: string) => str(data[key]);
    let row: { accountId: string | null } | null = null;
    let id: string | null;
    if ((id = by('budgetId'))) row = await this.prisma.budget.findUnique({ where: { id }, select });
    else if ((id = by('debtId'))) {
      // A debt is the transaction that opened it: an expense (lent) or an income (borrowed).
      row =
        (await this.prisma.expense.findFirst({ where: { id }, select })) ??
        (await this.prisma.income.findFirst({ where: { id }, select }));
    }
    else if ((id = by('capId'))) row = await this.prisma.merchantSpendingCap.findUnique({ where: { id }, select });
    else if ((id = by('purchaseRequestId'))) row = await this.prisma.purchaseRequest.findUnique({ where: { id }, select });
    else if ((id = by('subscriptionId'))) row = await this.prisma.userSubscription.findUnique({ where: { id }, select });
    else if ((id = by('vehicleId'))) row = await this.prisma.vehicle.findUnique({ where: { id }, select });
    else if ((id = by('petId'))) row = await this.prisma.pet.findUnique({ where: { id }, select });
    else if ((id = by('installmentPlanId'))) row = await this.prisma.installmentPlan.findUnique({ where: { id }, select });
    else if ((id = by('inboundReceiptId'))) row = await this.prisma.inboundReceipt.findUnique({ where: { id }, select });
    else if ((id = by('participantId'))) row = await this.prisma.receiptSplitParticipant.findUnique({ where: { id }, select });
    else if ((id = by('expenseRecurringId'))) {
      row = await this.prisma.expense.findFirst({ where: { recurringId: id, userId }, select });
    }
    return row?.accountId ?? null;
  }

  async list(userId: string): Promise<UserNotificationListResponse> {
    const where = await this.visibleWhere(userId);
    const [rows, unreadCount] = await Promise.all([
      this.prisma.userNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: HISTORY_LIST_LIMIT,
      }),
      this.prisma.userNotification.count({ where: { ...where, readAt: null } }),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        body: r.body,
        data: (r.data as Record<string, unknown>) ?? null,
        accountId: r.accountId,
        readAt: r.readAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      unreadCount,
    };
  }

  async markRead(userId: string, id: string): Promise<{ success: true }> {
    await this.prisma.userNotification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true };
  }

  async markAllRead(userId: string): Promise<{ success: true }> {
    await this.prisma.userNotification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true };
  }

  /** Access is checked when reading, so every way of losing it is covered. */
  private async visibleWhere(userId: string) {
    const scoped = await this.prisma.userNotification.findMany({
      where: { userId },
      select: { accountId: true, groupId: true, expenseId: true },
      distinct: ['accountId', 'groupId', 'expenseId'],
    });
    const ids = (key: 'accountId' | 'groupId' | 'expenseId') => [
      ...new Set(scoped.map((r) => r[key]).filter((v): v is string => !!v)),
    ];
    const accountIds = ids('accountId');
    const groupIds = ids('groupId');
    const expenseIds = ids('expenseId');

    const [accounts, groups, hidden] = await Promise.all([
      accountIds.length
        ? this.prisma.accountMember.findMany({
            where: { userId, accountId: { in: accountIds }, account: { deletedAt: null, isActive: true } },
            select: { accountId: true },
          })
        : [],
      groupIds.length
        ? this.prisma.expenseGroupMember.findMany({
            where: { userId, removedAt: null, groupId: { in: groupIds } },
            select: { groupId: true },
          })
        : [],
      expenseIds.length
        ? this.prisma.expense.findMany({
            where: { id: { in: expenseIds }, isPrivate: true, userId: { not: userId } },
            select: { id: true },
          })
        : [],
    ]);

    return {
      userId,
      createdAt: { gte: retentionCutoff(new Date()) },
      AND: [
        { OR: [{ accountId: null }, { accountId: { in: accounts.map((a) => a.accountId) } }] },
        { OR: [{ groupId: null }, { groupId: { in: groups.map((g) => g.groupId) } }] },
        { OR: [{ expenseId: null }, { expenseId: { notIn: hidden.map((e) => e.id) } }] },
      ],
    };
  }

  @Cron('20 3 * * *')
  async cleanup(now: Date = new Date()): Promise<void> {
    try {
      const { count } = await this.prisma.userNotification.deleteMany({
        where: { createdAt: { lt: retentionCutoff(now) } },
      });
      if (count) this.logger.log(`Deleted ${count} old notification history rows`);
    } catch (err) {
      this.logger.warn(`Notification history cleanup failed: ${(err as Error).message}`);
    }
  }
}

function retentionCutoff(now: Date): Date {
  return new Date(now.getTime() - HISTORY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}
