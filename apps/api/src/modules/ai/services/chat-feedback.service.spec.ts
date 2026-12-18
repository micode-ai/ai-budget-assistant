import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatFeedbackService } from './chat-feedback.service';

function setup(opts: { message?: unknown; tier?: number } = {}) {
  const prisma = {
    chatMessage: {
      findFirst: jest.fn().mockResolvedValue('message' in opts ? opts.message : { id: 'm1', conversationId: 'c1', toolName: 'get_expenses' }),
    },
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: opts.tier ?? 0 }) },
    chatMessageFeedback: { upsert: jest.fn().mockResolvedValue({}), deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
  return { prisma, svc: new ChatFeedbackService(prisma as never) };
}

describe('ChatFeedbackService', () => {
  it('upserts a down-vote with the tool snapshot and scopes the message lookup by account', async () => {
    const { prisma, svc } = setup();
    const res = await svc.submit('a1', 'u1', 'm1', { rating: 'down', reason: 'wrong_numbers', comment: ' off ', locale: 'pl' });
    expect(res).toEqual({ messageId: 'm1', rating: 'down', reason: 'wrong_numbers' });
    expect(prisma.chatMessage.findFirst.mock.calls[0][0].where.conversation.accountId).toBe('a1');
    const arg = prisma.chatMessageFeedback.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({ messageId_userId: { messageId: 'm1', userId: 'u1' } });
    expect(arg.create).toMatchObject({ toolNames: ['get_expenses'], comment: 'off', locale: 'pl', accountId: 'a1' });
  });

  it('drops reason and comment on an up-vote', async () => {
    const { prisma, svc } = setup();
    await svc.submit('a1', 'u1', 'm1', { rating: 'up', reason: 'other', comment: 'x' });
    expect(prisma.chatMessageFeedback.upsert.mock.calls[0][0].update).toMatchObject({ reason: null, comment: null });
  });

  it('404s on a message the caller cannot read', async () => {
    const { svc } = setup({ message: null });
    await expect(svc.submit('a1', 'u1', 'm1', { rating: 'up' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses accounts at encryptionTier >= 2', async () => {
    const { prisma, svc } = setup({ tier: 2 });
    await expect(svc.submit('a1', 'u1', 'm1', { rating: 'up' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.chatMessageFeedback.upsert).not.toHaveBeenCalled();
  });

  it('remove deletes only the caller vote', async () => {
    const { prisma, svc } = setup();
    await svc.remove('a1', 'u1', 'm1');
    expect(prisma.chatMessageFeedback.deleteMany).toHaveBeenCalledWith({ where: { messageId: 'm1', userId: 'u1' } });
  });
});
