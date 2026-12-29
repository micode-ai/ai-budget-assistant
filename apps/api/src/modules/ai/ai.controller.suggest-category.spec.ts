import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AiController } from './ai.controller';

const req = { user: { id: 'u1' }, accountId: 'a1' } as never;

function make(history: unknown) {
  const subscriptionsService = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
  const categorizationService = {
    suggestFromHistory: jest.fn().mockResolvedValue(history),
    categorize: jest.fn().mockResolvedValue({ categoryId: 'c2', categoryName: 'Food', confidence: 0.8 }),
  };
  const controller = Object.assign(Object.create(AiController.prototype), {
    categorizationService,
    subscriptionsService,
    prisma: { user: { findUnique: jest.fn().mockResolvedValue({ aiModel: 'balanced' }) } },
  }) as AiController;
  return { controller, subscriptionsService, categorizationService };
}

describe('AiController.suggestCategory', () => {
  it.each([[undefined], ['  '], [['a', 'b']], ['x'.repeat(100_000)]])('refuses %p with a 400', async (description) => {
    const { controller, categorizationService } = make(null);
    await expect(controller.suggestCategory(req, description as never)).rejects.toThrow(BadRequestException);
    expect(categorizationService.suggestFromHistory).not.toHaveBeenCalled();
  });

  it('answers from history for free', async () => {
    const { controller, subscriptionsService } = make({ categoryId: 'c1', categoryName: 'Fuel', confidence: 1 });
    await expect(controller.suggestCategory(req, 'orlen')).resolves.toMatchObject({ source: 'history' });
    expect(subscriptionsService.trackAiUsage).not.toHaveBeenCalled();
  });

  it('charges the model fallback before calling it', async () => {
    const { controller, subscriptionsService, categorizationService } = make(null);
    await expect(controller.suggestCategory(req, 'lunch')).resolves.toMatchObject({ source: 'ai' });
    expect(subscriptionsService.trackAiUsage).toHaveBeenCalledWith('u1', 'categorization', 0.5, 'a1');

    categorizationService.categorize.mockClear();
    subscriptionsService.trackAiUsage.mockRejectedValue(new ForbiddenException('limit'));
    await expect(controller.suggestCategory(req, 'lunch')).rejects.toThrow(ForbiddenException);
    expect(categorizationService.categorize).not.toHaveBeenCalled();
  });
});

describe('AiController.scanPriceTag', () => {
  it('answers a malformed body with a 400, not a raw ZodError', async () => {
    const { controller } = make(null);
    await expect(controller.scanPriceTag(req, {} as never)).rejects.toThrow(BadRequestException);
  });
});
