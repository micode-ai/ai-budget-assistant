import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ChartsService } from '../charts/charts.service';
import { ChartChannel, ChartSenderRegistry } from '../charts/chart-sender.registry';
import type { ChartPeriod, ChartType } from '../charts/chart-types';
import { refusalMessage } from '../../common/bot-i18n/shared-messages';
import type { ChartDigestCadence } from './chart-digest-schedule.util';

export const MAX_CHART_DIGESTS = 5;
const WHATSAPP_WINDOW_MS = 23 * 60 * 60 * 1000;

export class ChartDigestLimitError extends Error {}

export interface CreateChartDigestInput {
  channel: ChartChannel;
  target: string;
  chartType: ChartType;
  period: ChartPeriod;
  cadence: ChartDigestCadence;
  day: number;
  hour: number;
}

export type ChartDigestOutcome = 'sent' | 'refused' | 'window_closed' | 'failed';

export interface ChartDigestRow {
  id: string;
  userId: string;
  accountId: string;
  channel: string;
  target: string;
  chartType: string;
  period: string;
  cadence: string;
  day: number;
  hour: number;
  lastSentAt: Date | null;
}

@Injectable()
export class ChartDigestService {
  private readonly logger = new Logger(ChartDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly charts: ChartsService,
    private readonly senders: ChartSenderRegistry,
  ) {}

  async list(userId: string) {
    return this.prisma.scheduledChartDigest.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  /** Upsert on (userId, chartType); a NEW schedule past the cap throws `ChartDigestLimitError`. */
  async create(userId: string, accountId: string, input: CreateChartDigestInput) {
    const existing = await this.prisma.scheduledChartDigest.findUnique({
      where: { userId_chartType: { userId, chartType: input.chartType } },
      select: { id: true },
    });
    if (!existing) {
      const count = await this.prisma.scheduledChartDigest.count({ where: { userId } });
      if (count >= MAX_CHART_DIGESTS) throw new ChartDigestLimitError('chart digest limit reached');
    }
    const data = { accountId, ...input, lastSentAt: null };
    return this.prisma.scheduledChartDigest.upsert({
      where: { userId_chartType: { userId, chartType: input.chartType } },
      create: { userId, ...data },
      update: data,
    });
  }

  /** Scoped by userId so one user can never remove another's schedule. */
  async remove(userId: string, id: string): Promise<boolean> {
    const res = await this.prisma.scheduledChartDigest.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }

  async runOne(row: ChartDigestRow, now: Date = new Date()): Promise<ChartDigestOutcome> {
    const channel = row.channel as ChartChannel;
    const sender = this.senders.get(channel);
    if (!sender) return 'failed';
    try {
      if (channel === 'whatsapp') {
        const link = await this.prisma.whatsAppLink.findUnique({
          where: { userId: row.userId },
          select: { lastInboundAt: true, isActive: true },
        });
        const open =
          !!link?.isActive && !!link.lastInboundAt && now.getTime() - link.lastInboundAt.getTime() <= WHATSAPP_WINDOW_MS;
        if (!open) return 'window_closed';
      }
      const account = await this.prisma.account.findUnique({ where: { id: row.accountId }, select: { deletedAt: true, archivedAt: true } });
      if (account?.deletedAt || account?.archivedAt) return 'refused';
      const user = await this.prisma.user.findUnique({ where: { id: row.userId }, select: { language: true } });
      const lang = user?.language ?? 'en';
      const outcome = await this.charts.getChart(row.userId, row.accountId, {
        type: row.chartType as ChartType,
        period: row.period as ChartPeriod,
      });
      if (!outcome.ok) {
        await sender.sendText(row.target, refusalMessage(outcome.refusal, lang));
        return 'refused';
      }
      await sender.sendChart(row.target, outcome.png, outcome.caption, [], lang);
      await this.prisma.scheduledChartDigest.update({ where: { id: row.id }, data: { lastSentAt: now } });
      return 'sent';
    } catch (err) {
      this.logger.warn(`ChartDigestService.runOne failed for ${row.id}: ${err instanceof Error ? err.message : err}`);
      return 'failed';
    }
  }
}
