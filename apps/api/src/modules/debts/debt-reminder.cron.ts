import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import * as ni18n from '../notifications/notification-i18n';
import { isNudgePaused } from '../notifications/nudge-pause.util';
import { paginateById } from '../../common/utils/paginate';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { FOLLOW_UP_OVERDUE_DAYS, utcDay } from './debt-follow-up.util';

const BATCH_SIZE = 500;

type Pass = 'upcoming' | 'overdue' | 'followUp' | 'snoozeEnd';

interface DebtFilter {
  id?: { in: string[] };
  debtDueDate: Date | { in: Date[] } | { lt: Date };
}

interface DueDebt {
  id: string;
  userId: string;
  amount: unknown;
  currencyCode: string;
  debtContactName: string | null;
  user?: { nudgesPausedUntil: Date | null } | null;
}

const DEBT_SELECT = {
  id: true,
  userId: true,
  amount: true,
  currencyCode: true,
  debtContactName: true,
  user: { select: { nudgesPausedUntil: true } },
} as const;

@Injectable()
export class DebtReminderCron {
  private readonly logger = new Logger(DebtReminderCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Runs daily at 09:00 UTC. A debt is reminded about 3 days before it is due, the day after,
   * 7 and 30 days after, and on the day a snooze ends.
   */
  @Cron('0 9 * * *')
  async handleDebtReminders() {
    this.logger.log('Running debt reminder cron...');

    const now = new Date();
    const passes: [Pass, DebtFilter][] = [
      ['upcoming', { debtDueDate: utcDay(now, 3) }],
      ['overdue', { debtDueDate: utcDay(now, -1) }],
      ['followUp', { debtDueDate: { in: FOLLOW_UP_OVERDUE_DAYS.map((d) => utcDay(now, -d)) } }],
    ];

    await Promise.all([
      ...passes.flatMap(([pass, filter]) => [
        this.notifyLentDebts(filter, pass, now),
        this.notifyBorrowedDebts(filter, pass, now),
      ]),
      this.notifyEndedSnoozes(now),
    ]);

    this.logger.log('Debt reminder cron complete');
  }

  private async notifyEndedSnoozes(now: Date) {
    const today = utcDay(now);
    const pages = paginateById(
      (cursor) =>
        this.prisma.debtFollowUp.findMany({
          where: { snoozedUntil: today, muted: false },
          select: { id: true, debtId: true },
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );

    for await (const rows of pages) {
      // A snooze that ends before the due date needs nothing: the normal schedule covers it.
      const filter: DebtFilter = { id: { in: rows.map((r) => r.debtId) }, debtDueDate: { lt: today } };
      await this.notifyLentDebts(filter, 'snoozeEnd', now);
      await this.notifyBorrowedDebts(filter, 'snoozeEnd', now);
    }
  }

  private async notifyLentDebts(filter: DebtFilter, pass: Pass, now: Date) {
    const pages = paginateById(
      (cursor) =>
        this.prisma.expense.findMany({
          where: { ...filter, isDebt: true, isDeleted: false, account: LIVE_ACCOUNT },
          select: DEBT_SELECT,
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );

    for await (const debts of pages) {
      const repayments = await this.prisma.income.findMany({
        where: {
          relatedDebtExpenseId: { in: debts.map((d) => d.id) },
          isDebtRepayment: true,
          isDeleted: false,
        },
        select: { relatedDebtExpenseId: true, amount: true },
      });
      await this.remind(
        debts,
        repayments.map((r) => ({ debtId: r.relatedDebtExpenseId, amount: r.amount })),
        'lent',
        pass,
        now,
      );
    }
  }

  private async notifyBorrowedDebts(filter: DebtFilter, pass: Pass, now: Date) {
    const pages = paginateById(
      (cursor) =>
        this.prisma.income.findMany({
          where: { ...filter, isDebt: true, isDeleted: false, account: LIVE_ACCOUNT },
          select: DEBT_SELECT,
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );

    for await (const debts of pages) {
      const repayments = await this.prisma.expense.findMany({
        where: {
          relatedDebtIncomeId: { in: debts.map((d) => d.id) },
          isDebtRepayment: true,
          isDeleted: false,
        },
        select: { relatedDebtIncomeId: true, amount: true },
      });
      await this.remind(
        debts,
        repayments.map((r) => ({ debtId: r.relatedDebtIncomeId, amount: r.amount })),
        'borrowed',
        pass,
        now,
      );
    }
  }

  /** Sends one batch, leaving out settled, muted, snoozed and (repeats only) away-mode debts. */
  private async remind(
    debts: DueDebt[],
    repayments: { debtId: string | null; amount: unknown }[],
    type: 'lent' | 'borrowed',
    pass: Pass,
    now: Date,
  ) {
    const repaidByDebt = new Map<string, number>();
    for (const r of repayments) {
      if (!r.debtId) continue;
      repaidByDebt.set(r.debtId, (repaidByDebt.get(r.debtId) ?? 0) + Number(r.amount));
    }

    const followUps = await this.prisma.debtFollowUp.findMany({
      where: { debtId: { in: debts.map((d) => d.id) } },
      select: { debtId: true, muted: true, snoozedUntil: true },
    });
    const followUpByDebt = new Map(followUps.map((f) => [f.debtId, f]));
    const today = utcDay(now);

    for (const debt of debts) {
      const remaining = Number(debt.amount) - (repaidByDebt.get(debt.id) ?? 0);
      if (remaining <= 0) continue;

      const followUp = followUpByDebt.get(debt.id);
      if (followUp?.muted) continue;
      // `>=`: on the day a snooze ends the snoozeEnd pass sends, so the others must not.
      if (pass !== 'snoozeEnd' && followUp?.snoozedUntil && followUp.snoozedUntil >= today) continue;
      // Away mode drops the repeats only; due-date reminders and a requested snooze still arrive.
      if (pass === 'followUp' && isNudgePaused(debt.user?.nudgesPausedUntil, now)) continue;

      const params = {
        contactName: debt.debtContactName || 'Unknown',
        amount: remaining.toFixed(2),
        currencyCode: debt.currencyCode,
        type,
      };
      const title =
        pass === 'upcoming'
          ? (lang: string) => ni18n.debtUpcomingTitle(lang, { ...params, days: 3 })
          : (lang: string) => ni18n.debtOverdueTitle(lang, params);
      const body =
        pass === 'upcoming'
          ? (lang: string) => ni18n.debtUpcomingBody(lang, { ...params, days: 3 })
          : pass === 'overdue'
            ? (lang: string) => ni18n.debtOverdueBody(lang, params)
            : (lang: string) => ni18n.debtStillOpenBody(lang, params);

      this.notificationsService
        .sendToUser(debt.userId, title, body, { debtId: debt.id }, 'debt_reminder')
        .catch(logFireAndForget(this.logger, `DebtReminderCron.sendToUser#${type}-${pass}`));
    }
  }
}
