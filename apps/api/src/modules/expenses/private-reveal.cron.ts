import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { invalidateExpenseChatCache } from './expense-cache.util';

/**
 * Opens private expenses on their `privateUntil` day. It clears the flag instead of making every
 * reader compare dates, and the `updatedAt` bumps let other members' devices pull the details.
 * Hourly, so a failed run is retried the same day. The day is UTC.
 */
@Injectable()
export class PrivateRevealCron {
  private readonly logger = new Logger(PrivateRevealCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  @Cron('5 * * * *')
  async reveal(now: Date = new Date()): Promise<void> {
    const today = new Date(now.toISOString().slice(0, 10));
    const due = await this.prisma.expense.findMany({
      where: { isPrivate: true, privateUntil: { lte: today } },
      select: { id: true, accountId: true },
      take: 500,
    });
    if (due.length === 0) return;

    const ids = due.map((e) => e.id);
    const touched = { where: { expenseId: { in: ids } }, data: { updatedAt: now } };
    await this.prisma.$transaction([
      this.prisma.expense.updateMany({
        where: { id: { in: ids } },
        data: { isPrivate: false, privateUntil: null, updatedAt: now },
      }),
      this.prisma.expenseItem.updateMany(touched),
      this.prisma.expenseTag.updateMany(touched),
    ]);

    for (const accountId of new Set(due.map((e) => e.accountId))) {
      void invalidateExpenseChatCache(this.cache, accountId).catch(
        logFireAndForget(this.logger, 'PrivateRevealCron.invalidateChatCache'),
      );
    }
    this.logger.log(`Revealed ${ids.length} private expense(s)`);
  }
}
