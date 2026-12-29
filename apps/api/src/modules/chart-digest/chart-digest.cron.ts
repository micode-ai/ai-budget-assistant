import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { DEFAULT_PAGINATE_BATCH_SIZE, paginateById } from '../../common/utils/paginate';
import { ChartDigestService } from './chart-digest.service';
import { chartDigestPeriodKey, isChartDigestDue, ChartDigestCadence } from './chart-digest-schedule.util';

const LOCK_TTL_SEC = 32 * 24 * 60 * 60;

/** Hourly sweep over every schedule; one row's failure never stops the rest. Logs ids only. */
@Injectable()
export class ChartDigestCron {
  private readonly logger = new Logger(ChartDigestCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly service: ChartDigestService,
  ) {}

  @Cron('10 * * * *')
  async run(now: Date = new Date()): Promise<number> {
    let attempted = 0;
    // No predicate the sweep itself mutates (a send stamps lastSentAt) — same hazard as VoiceDigestCron.
    const pages = paginateById((cursor) =>
      this.prisma.scheduledChartDigest.findMany({
        where: cursor ? { id: { gt: cursor } } : {},
        include: { user: { select: { timezone: true } } },
        take: DEFAULT_PAGINATE_BATCH_SIZE,
        orderBy: { id: 'asc' },
      }),
    );
    for await (const page of pages) {
      for (const row of page) {
        try {
          const cadence = row.cadence as ChartDigestCadence;
          const tz = row.user.timezone;
          if (!isChartDigestDue({ now, timeZone: tz, cadence, day: row.day, hour: row.hour, lastSentAt: row.lastSentAt, createdAt: row.createdAt })) continue;
          const lockKey = `cd:${row.id}:${chartDigestPeriodKey(now, tz, cadence)}`;
          const acquired = await this.cache.setIfAbsent(lockKey, LOCK_TTL_SEC);
          if (!acquired) continue;
          attempted += 1;
          const outcome = await this.service.runOne(row, now);
          // Nothing was delivered: give the slot back for the next sweeps inside RETRY_HOURS.
          if (outcome === 'failed') await this.cache.del(lockKey);
        } catch (err) {
          this.logger.warn(`ChartDigestCron.run failed for ${row.id}: ${err instanceof Error ? err.message : err}`);
        }
      }
    }
    return attempted;
  }
}
