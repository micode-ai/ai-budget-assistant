import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SemanticExpenseFilterService } from './semantic-expense-filter.service';

const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    chat: { completions: { create: mockChatCreate } },
  })),
}));

describe('SemanticExpenseFilterService', () => {
  let service: SemanticExpenseFilterService;

  const list = [
    { id: 'e1', description: 'Milk', merchant: null, category: 'Groceries', amount: 3, currencyCode: 'PLN' },
    { id: 'e2', description: 'Beer', merchant: null, category: 'Groceries', amount: 8, currencyCode: 'PLN' },
    { id: 'e3', description: 'Bread', merchant: null, category: 'Groceries', amount: 5, currencyCode: 'PLN' },
  ];

  beforeEach(async () => {
    mockChatCreate.mockReset();
    const moduleRef = await Test.createTestingModule({
      providers: [
        SemanticExpenseFilterService,
        { provide: ConfigService, useValue: { get: () => 'sk-test' } },
      ],
    }).compile();
    service = moduleRef.get(SemanticExpenseFilterService);
  });

  it('returns an empty set without calling the model for empty input', async () => {
    const ids = await service.filter([], 'beer');
    expect(ids.size).toBe(0);
    expect(mockChatCreate).not.toHaveBeenCalled();
  });

  it('maps model line-indices back to the correct expense IDs (cross-language)', async () => {
    mockChatCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"indices":[2]}' } }] });
    const ids = await service.filter(list, 'пиво');
    expect([...ids]).toEqual(['e2']);
  });

  it('unions model indices with deterministic substring matches', async () => {
    mockChatCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"indices":[2]}' } }] });
    const ids = await service.filter(list, 'milk');
    expect([...ids].sort()).toEqual(['e1', 'e2']);
  });

  it('keeps substring matches even when the model returns none', async () => {
    const withNetflix = [
      { id: 'a', description: 'lunch', merchant: 'Netflix', category: null, amount: 40, currencyCode: 'PLN' },
      { id: 'b', description: 'coffee', merchant: null, category: null, amount: 12, currencyCode: 'PLN' },
    ];
    mockChatCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"indices":[]}' } }] });
    const ids = await service.filter(withNetflix, 'netflix');
    expect([...ids]).toEqual(['a']);
  });

  it('degrades to substring-only on model failure, never returns everything', async () => {
    mockChatCreate.mockRejectedValueOnce(new Error('boom'));
    const ids = await service.filter(list, 'пиво');
    expect(ids.size).toBe(0);
  });

  it('substring matches survive a model failure', async () => {
    mockChatCreate.mockRejectedValueOnce(new Error('boom'));
    const ids = await service.filter(list, 'bread');
    expect([...ids]).toEqual(['e3']);
  });

  it('ignores hallucinated out-of-range indices', async () => {
    mockChatCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"indices":[2,99,0]}' } }] });
    const ids = await service.filter(list, 'beer');
    expect([...ids]).toEqual(['e2']);
  });
});
