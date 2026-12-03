import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';

export const MAX_PINNED_QUESTIONS = 8;

const SELECT = { id: true, text: true, createdAt: true } as const;

@Injectable()
export class ChatPinnedQuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.chatPinnedQuestion.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      take: MAX_PINNED_QUESTIONS,
      select: SELECT,
    });
  }

  async pin(userId: string, rawText: string) {
    const text = rawText.trim();
    const existing = await this.prisma.chatPinnedQuestion.findUnique({
      where: { userId_text: { userId, text } },
      select: SELECT,
    });
    if (existing) return existing;
    const count = await this.prisma.chatPinnedQuestion.count({ where: { userId } });
    if (count >= MAX_PINNED_QUESTIONS) {
      throw new BadRequestException({ code: 'PIN_LIMIT_REACHED', message: 'Pinned question limit reached' });
    }
    try {
      return await this.prisma.chatPinnedQuestion.create({ data: { userId, text }, select: SELECT });
    } catch (e) {
      // Concurrent pin of the same text: return the row the other request made.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const row = await this.prisma.chatPinnedQuestion.findUnique({
          where: { userId_text: { userId, text } },
          select: SELECT,
        });
        if (row) return row;
      }
      throw e;
    }
  }

  async unpin(userId: string, id: string): Promise<void> {
    const res = await this.prisma.chatPinnedQuestion.deleteMany({ where: { id, userId } });
    if (res.count === 0) throw new NotFoundException('Pinned question not found');
  }
}
