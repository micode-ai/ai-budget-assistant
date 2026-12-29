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

/** Days from today to the due date a service plan is reminded on: before, on the day, and twice after. */
const SERVICE_DAYS = [3, 0, -1, -7];

/**
 * Daily 09:00: a push for pending payments, under the debt-reminder push type and its preference.
 * A purchase plan is reminded three days before and a day after, with the debt copy; an advance payment
 * for a service on every one of `SERVICE_DAYS`, with its own copy. Paid payments are never selected.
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
    for (const days of SERVICE_DAYS) await this.notify(new Date(today.getTime() + days * DAY_MS), days);
  }

  private async notify(dueDate: Date, days: number) {
    const kind = days > 0 ? 'upcoming' : 'overdue';
    const purchasesToo = days === 3 || days === -1;
    const pages = paginateById(
      (cursor) =>
        this.prisma.installmentPayment.findMany({
          where: {
            status: 'pending',
            dueDate,
            plan: { status: 'active', account: LIVE_ACCOUNT, ...(purchasesToo ? {} : { service: { not: null } }) },
          },
          select: {
            id: true,
            amount: true,
            plan: { select: { id: true, userId: true, name: true, currencyCode: true, service: true } },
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
        const service = { name: p.plan.name, amount: params.amount, currencyCode: p.plan.currencyCode, days };
        const send = p.plan.service
          ? this.notificationsService.sendToUser(
              p.plan.userId,
              (lang) => ni18n.servicePaymentTitle(lang, service),
              (lang) => ni18n.servicePaymentBody(lang, service),
              data,
              'debt_reminder',
            )
          : kind === 'upcoming'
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
        send.catch(logFireAndForget(this.logger, `InstallmentReminderCron.sendToUser#${days}`));
      }
    }
  }
}
