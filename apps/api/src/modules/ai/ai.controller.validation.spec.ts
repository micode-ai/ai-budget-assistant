import 'reflect-metadata';
import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { AiController } from './ai.controller';
import {
  AI_TEXT_MAX_CHARS,
  CategorizeDto,
  ChatMessageDto,
  ConfirmChatActionDto,
  CreateGoalDto,
  ExtractTextDto,
  ParseTextDto,
  RejectChatActionDto,
  SetConversationPinnedDto,
  SetConversationSharedDto,
  SuggestProjectDto,
  TranscribeDto,
  UpdateGoalDto,
} from './dto';

// Same options as the global pipe in main.ts.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});

const run = (metatype: ArgumentMetadata['metatype'], value: unknown) =>
  pipe.transform(value, { type: 'body', metatype });

const ids = { conversationId: 'c-1', actionId: 'a-1' };
const goal = { name: 'Trip', targetAmount: 1200.5, currencyCode: 'PLN', deadline: '2027-06-01' };

describe('AI controller request bodies', () => {
  it.each([
    ['transcribe', 0, TranscribeDto],
    ['parseExpense', 1, ParseTextDto],
    ['parseIncome', 1, ParseTextDto],
    ['categorize', 1, CategorizeDto],
    ['chat', 1, ChatMessageDto],
    ['confirmAction', 1, ConfirmChatActionDto],
    ['rejectAction', 1, RejectChatActionDto],
    ['setConversationShared', 2, SetConversationSharedDto],
    ['setConversationPinned', 2, SetConversationPinnedDto],
    ['extractText', 1, ExtractTextDto],
    ['suggestProject', 1, SuggestProjectDto],
    ['createGoal', 1, CreateGoalDto],
    ['updateGoal', 2, UpdateGoalDto],
  ] as const)('%s binds its DTO class, so the global pipe sees it', (method, index, dto) => {
    const types = Reflect.getMetadata('design:paramtypes', AiController.prototype, method);
    expect(types[index]).toBe(dto);
  });

  // What the mobile app and web build send (apps/mobile/src/services/ai.api.ts).
  it.each([
    [TranscribeDto, { audio: 'AAAA' }],
    [ParseTextDto, { text: 'coffee 12' }],
    [ChatMessageDto, { message: 'hi' }],
    [ChatMessageDto, { message: 'hi', conversationId: 'c-1', mentions: [{ userId: 'u-2' }], isShared: true }],
    [ConfirmChatActionDto, ids],
    [ConfirmChatActionDto, { ...ids, skipIndexes: [0, 2], amountOverrides: { '1': 9.5 } }],
    [RejectChatActionDto, ids],
    [SetConversationSharedDto, { isShared: false }],
    [SetConversationPinnedDto, { pinned: true }],
    [ExtractTextDto, { imageBase64: 'AAAA' }],
    [SuggestProjectDto, { description: 'hotel', date: '2027-01-05' }],
    [CreateGoalDto, goal],
    [UpdateGoalDto, { currentAmount: 0 }],
    [UpdateGoalDto, { status: 'paused' }],
  ])('%p accepts %j unchanged', async (dto, body) => {
    await expect(run(dto, body)).resolves.toEqual(body);
  });

  it.each([
    [TranscribeDto, {}],
    [ParseTextDto, {}],
    [ParseTextDto, { text: 'x'.repeat(AI_TEXT_MAX_CHARS + 1) }],
    [CategorizeDto, { description: '' }],
    [ChatMessageDto, {}],
    [ChatMessageDto, { message: 'x'.repeat(AI_TEXT_MAX_CHARS + 1) }],
    [ChatMessageDto, { message: 'hi', accountId: 'other' }],
    [ChatMessageDto, { message: 'hi', mentions: [{}] }],
    [ChatMessageDto, { message: 'hi', mentions: 'u-2' }],
    [ConfirmChatActionDto, { conversationId: 'c-1' }],
    [ConfirmChatActionDto, { ...ids, skipIndexes: ['x'] }],
    [ConfirmChatActionDto, { ...ids, skipIndexes: Array.from({ length: 11 }, (_, i) => i) }],
    [ConfirmChatActionDto, { ...ids, amountOverrides: 5 }],
    [SetConversationSharedDto, {}],
    [SetConversationPinnedDto, {}],
    [ExtractTextDto, {}],
    [SuggestProjectDto, { description: 'hotel' }],
    [CreateGoalDto, { ...goal, targetAmount: 'much' }],
    [CreateGoalDto, { ...goal, deadline: 'soon' }],
    [CreateGoalDto, { ...goal, accountId: 'other' }],
    [UpdateGoalDto, { targetAmount: null }],
    [UpdateGoalDto, { currentAmount: -1 }],
    [UpdateGoalDto, { status: 'deleted' }],
  ])('%p rejects %j with a 400', async (dto, body) => {
    await expect(run(dto, body)).rejects.toThrow(BadRequestException);
  });
});
