import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SemanticNameMatcherService } from './semantic-name-matcher.service';

const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    chat: { completions: { create: mockChatCreate } },
  })),
}));

const reply = (content: string) => ({ choices: [{ message: { content } }] });

describe('SemanticNameMatcherService', () => {
  let service: SemanticNameMatcherService;
  const names = ['Zakupy budowlane', 'Plytka', 'Jedzenie'];

  beforeEach(async () => {
    mockChatCreate.mockReset();
    const moduleRef = await Test.createTestingModule({
      providers: [
        SemanticNameMatcherService,
        { provide: ConfigService, useValue: { get: () => 'sk-test' } },
      ],
    }).compile();
    service = moduleRef.get(SemanticNameMatcherService);
  });

  it('returns [] without calling the model for no names or an empty subject', async () => {
    expect(await service.match([], 'ремонт')).toEqual([]);
    expect(await service.match(names, '  ')).toEqual([]);
    expect(mockChatCreate).not.toHaveBeenCalled();
  });

  it('sends the numbered names and the subject, with the cheap-model JSON settings', async () => {
    mockChatCreate.mockResolvedValueOnce(reply('{"indices":[1,2]}'));
    await service.match(names, 'ремонт');
    const req = mockChatCreate.mock.calls[0][0];
    const prompt: string = req.messages[0].content;
    expect(prompt).toContain('1. Zakupy budowlane');
    expect(prompt).toContain('2. Plytka');
    expect(prompt).toContain('3. Jedzenie');
    expect(prompt).toContain('ремонт');
    expect(req.temperature).toBe(0);
    expect(req.response_format).toEqual({ type: 'json_object' });
  });

  it('maps 1-based model indices to 0-based indices', async () => {
    mockChatCreate.mockResolvedValueOnce(reply('{"indices":[1,2]}'));
    expect(await service.match(names, 'ремонт')).toEqual([0, 1]);
  });

  it('ignores out-of-range indices', async () => {
    mockChatCreate.mockResolvedValueOnce(reply('{"indices":[0,2,4,99]}'));
    expect(await service.match(names, 'ремонт')).toEqual([1]);
  });

  it('returns [] for a genuine "no match"', async () => {
    mockChatCreate.mockResolvedValueOnce(reply('{"indices":[]}'));
    expect(await service.match(names, 'ремонт')).toEqual([]);
  });

  it('returns null on a model error', async () => {
    mockChatCreate.mockRejectedValueOnce(new Error('boom'));
    expect(await service.match(names, 'ремонт')).toBeNull();
  });

  it('returns null on unparseable model output', async () => {
    mockChatCreate.mockResolvedValueOnce(reply('not json'));
    expect(await service.match(names, 'ремонт')).toBeNull();
  });
});
