import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

/** Aggregates of chat answer feedback for the admin page. No message text, no user identity. */
@Injectable()
export class AdminChatFeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(rawDays?: number) {
    const days = Math.min(Math.max(Math.floor(rawDays || 30), 1), 365);
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await this.prisma.chatMessageFeedback.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 5000,
      select: { id: true, createdAt: true, rating: true, reason: true, comment: true, toolNames: true, locale: true },
    });
    const totals = { up: 0, down: 0 };
    const byTool = new Map<string, { up: number; down: number }>();
    const byReason = new Map<string, number>();
    for (const r of rows) {
      const down = r.rating === 'down';
      totals[down ? 'down' : 'up']++;
      for (const tool of r.toolNames.length ? r.toolNames : ['(no tool)']) {
        const e = byTool.get(tool) ?? { up: 0, down: 0 };
        e[down ? 'down' : 'up']++;
        byTool.set(tool, e);
      }
      if (down) byReason.set(r.reason ?? 'none', (byReason.get(r.reason ?? 'none') ?? 0) + 1);
    }
    return {
      days,
      totals,
      byTool: [...byTool].map(([tool, v]) => ({ tool, ...v })).sort((a, b) => b.down - a.down),
      byReason: [...byReason].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
      recent: rows
        .filter((r) => r.rating === 'down')
        .slice(0, 50)
        .map((r) => ({
          id: r.id,
          createdAt: r.createdAt.toISOString(),
          tools: r.toolNames,
          reason: r.reason,
          comment: r.comment,
          locale: r.locale,
        })),
    };
  }
}
