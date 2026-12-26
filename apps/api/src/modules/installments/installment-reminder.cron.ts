import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import * as ni18n from '../notifications/notification-i18n';
import { paginateById } from '../../common/utils/paginate';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { parseDateOnly } from './installment-schedule.util';

const BATCH_SIZE = 500;
const DAY_MS = 86_400_000;

/**
 * Daily 09:00: a push for pending instalment payments due in three days or due yesterday.
 * Reuses the debt-reminder push type (and its preference) and copy: an instalment is money owed.
 */
@Injectable()
export class InstallmentReminderCron {
  private readonly logger = new Logger(InstallmentReminderCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Cron('0 9 * * *')
  async handleReminders(now: Date = new Date()) {
    const today = parseDateOnly(now.toISOString().slice(0, 10));
    await this.notify(new Date(today.getTime() + 3 * DAY_MS), 'upcoming');
    await this.notify(new Date(today.getTime() - DAY_MS), 'overdue');
  }

  private async notify(dueDate: Date, kind: 'upcoming' | 'overdue') {
    const pages = paginateById(
      (cursor) =>
        this.prisma.installmentPayment.findMany({
          where: { status: 'pending', dueDate, plan: { status: 'active', account: LIVE_ACCOUNT } },
          select: {
            id: true,
            amount: true,
            plan: { select: { id: true, userId: true, name: true, currencyCode: true } },
          },
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );
    for await (const batch of pages) {
      for (const p of batch) {
        const params = {
          contactName: p.plan.name,
          amount: Number(p.amount).toFixed(2),
          currencyCode: p.plan.currencyCode,
          type: 'borrowed' as const,
        };
        const data = { installmentPlanId: p.plan.id, installmentPaymentId: p.id };
        const send =
          kind === 'upcoming'
            ? this.notificationsService.sendToUser(
                p.plan.userId,
                (lang) => ni18n.debtUpcomingTitle(lang, { ...params, days: 3 }),
                (lang) => ni18n.debtUpcomingBody(lang, { ...params, days: 3 }),
                data,
                'debt_reminder',
              )
            : this.notificationsService.sendToUser(
                p.plan.userId,
                (lang) => ni18n.debtOverdueTitle(lang, params),
                (lang) => ni18n.debtOverdueBody(lang, params),
                data,
                'debt_reminder',
              );
        send.catch(logFireAndForget(this.logger, `InstallmentReminderCron.sendToUser#${kind}`));
      }
    }
  }
}
