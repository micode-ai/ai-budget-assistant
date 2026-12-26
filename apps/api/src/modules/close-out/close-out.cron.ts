import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InsightNotificationLedger } from '../insights/insight-notification-ledger.service';
import * as ni18n from '../notifications/notification-i18n';
import { paginateById } from '../../common/utils/paginate';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { CloseOutService } from './close-out.service';
import { CLOSE_OUT_PUSH_DAYS_LEFT, closeOutPeriod, ymd } from './close-out.util';

const BATCH_SIZE = 500;

export function closeOutDedupKey(userId: string, periodStart: string): string {
  return `closeout:${userId}:${periodStart}`;
}

/**
 * Two days before the (financial) month ends, nudge users whose default account still has
 * clean-up work. Silent for clean accounts, once per period, gated by `notifyMonthEndCloseout`.
 * Quiet hours are applied by `NotificationsService` (the push is held, not dropped).
 */
@Injectable()
export class CloseOutCron {
  private readonly logger = new Logger(CloseOutCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly ledger: InsightNotificationLedger,
    private readonly closeOut: CloseOutService,
  ) {}

  @Cron('30 9 * * *')
  async handleCloseOut(now: Date = new Date()) {
    let sent = 0;
    const pages = paginateById(
      (cursor) =>
        this.prisma.user.findMany({
          where: {
            notifyMonthEndCloseout: true,
            pushToken: { not: null },
            isActive: true,
            defaultAccountId: { not: null },
          },
          select: { id: true, defaultAccountId: true, currencyCode: true },
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );

    for await (const users of pages) {
      const accountIds = [...new Set(users.map((u) => u.defaultAccountId).filter((id): id is string => !!id))];
      const accounts = await this.prisma.account.findMany({
        where: { id: { in: accountIds } },
        select: { id: true, monthAnchorDay: true, deletedAt: true, archivedAt: true },
      });
      const anchors = new Map(accounts.map((a) => [a.id, a.monthAnchorDay ?? null]));
      // Another owner may have deleted an account this user still has as default.
      const deleted = new Set(accounts.filter((a) => a.deletedAt || a.archivedAt).map((a) => a.id));
      for (const u of users) {
        const accountId = u.defaultAccountId;
        if (!accountId || deleted.has(accountId)) continue;
        try {
          const { start, daysLeft } = closeOutPeriod(now, anchors.get(accountId) ?? null);
          if (daysLeft !== CLOSE_OUT_PUSH_DAYS_LEFT) continue;
          const checklist = await this.closeOut.getChecklist(accountId, u.currencyCode || 'USD', now);
          if (!checklist.hasWork) continue;
          if (!(await this.ledger.tryRecord(accountId, 'month_end_closeout', closeOutDedupKey(u.id, ymd(start))))) continue;
          this.notifications
            .sendToUser(
              u.id,
              (lang) => ni18n.monthEndCloseoutTitle(lang),
              (lang) => ni18n.monthEndCloseoutBody(lang),
              { type: 'month_end_closeout', periodEnd: checklist.periodEnd, accountId },
              'month_end_closeout',
            )
            .catch(logFireAndForget(this.logger, 'CloseOutCron.sendToUser'));
          sent++;
        } catch (e) {
          this.logger.warn(`close-out push failed for user ${u.id}`, e as Error);
        }
      }
    }
    this.logger.log(`close-out: ${sent} pushes queued`);
  }
}
