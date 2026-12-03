import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ChatPinnedQuestionsService, MAX_PINNED_QUESTIONS } from './chat-pinned-questions.service';

function make() {
  const model = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
  };
  const svc = new ChatPinnedQuestionsService({ chatPinnedQuestion: model } as any);
  return { svc, model };
}

describe('ChatPinnedQuestionsService', () => {
  it('trims and creates a pin', async () => {
    const { svc, model } = make();
    model.findUnique.mockResolvedValue(null);
    model.count.mockResolvedValue(0);
    model.create.mockResolvedValue({ id: 'p1', text: 'q' });
    await svc.pin('u1', '  q ');
    expect(model.create).toHaveBeenCalledWith(expect.objectContaining({ data: { userId: 'u1', text: 'q' } }));
  });

  it('is idempotent for an already pinned text', async () => {
    const { svc, model } = make();
    model.findUnique.mockResolvedValue({ id: 'p1', text: 'q' });
    await expect(svc.pin('u1', 'q')).resolves.toEqual({ id: 'p1', text: 'q' });
    expect(model.create).not.toHaveBeenCalled();
  });

  it('rejects past the cap', async () => {
    const { svc, model } = make();
    model.findUnique.mockResolvedValue(null);
    model.count.mockResolvedValue(MAX_PINNED_QUESTIONS);
    await expect(svc.pin('u1', 'q')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('unpin 404s for a foreign pin and scopes by userId', async () => {
    const { svc, model } = make();
    model.deleteMany.mockResolvedValue({ count: 0 });
    await expect(svc.unpin('u1', 'x')).rejects.toBeInstanceOf(NotFoundException);
    expect(model.deleteMany).toHaveBeenCalledWith({ where: { id: 'x', userId: 'u1' } });
  });
});
