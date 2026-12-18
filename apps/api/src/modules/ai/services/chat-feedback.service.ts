import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { ChatFeedbackDto } from '../dto';

/**
 * Thumbs up/down on an assistant chat answer (docs/contracts/chat-answer-feedback.md).
 * Stores no message text. Deliberately NOT behind AiUsageGuard: a vote is never an AI call.
 */
@Injectable()
export class ChatFeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadVotableMessage(accountId: string, userId: string, messageId: string) {
    const message = await this.prisma.chatMessage.findFirst({
      where: {
        id: messageId,
        role: 'assistant',
        conversation: { accountId, OR: [{ isShared: true }, { userId }] },
      },
      select: { id: true, conversationId: true, toolName: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    return message;
  }

  async submit(accountId: string, userId: string, messageId: string, dto: ChatFeedbackDto) {
    const message = await this.loadVotableMessage(accountId, userId, messageId);
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    if ((account?.encryptionTier ?? 0) >= 2) {
      throw new ForbiddenException({ code: 'CHAT_FEEDBACK_UNAVAILABLE', message: 'Feedback is unavailable for this account' });
    }
    const isDown = dto.rating === 'down';
    const reason = isDown ? (dto.reason ?? null) : null;
    const comment = isDown ? dto.comment?.trim().slice(0, 280) || null : null;
    const data = {
      rating: dto.rating,
      reason,
      comment,
      toolNames: message.toolName ? [message.toolName] : [],
      locale: dto.locale ?? null,
    };
    await this.prisma.chatMessageFeedback.upsert({
      where: { messageId_userId: { messageId: message.id, userId } },
      create: { messageId: message.id, conversationId: message.conversationId, userId, accountId, ...data },
      update: data,
    });
    return { messageId: message.id, rating: dto.rating, reason };
  }

  async remove(accountId: string, userId: string, messageId: string): Promise<void> {
    await this.loadVotableMessage(accountId, userId, messageId);
    await this.prisma.chatMessageFeedback.deleteMany({ where: { messageId, userId } });
  }
}
