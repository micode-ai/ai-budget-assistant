import { CategorizationService, buildCategorizeFormat, buildParseFormat } from './categorization.service';

describe('categorization structured-output formats', () => {
  it('constrains category to the listed names (deduped) and is strict', () => {
    const f = buildCategorizeFormat(['Food', 'Fuel', 'Food']);
    expect(f.type).toBe('json_schema');
    expect(f.json_schema.strict).toBe(true);
    const schema: any = f.json_schema.schema;
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required.sort()).toEqual(['category', 'confidence']);
    expect(schema.properties.category.enum).toEqual(['Food', 'Fuel']);
  });

  it('falls back to a plain string when there are no categories', () => {
    const schema: any = buildCategorizeFormat([]).json_schema.schema;
    expect(schema.properties.category).toEqual({ type: 'string' });
  });

  it('expense parse requires every property incl. nullable merchant/currency; income has no merchant', () => {
    const exp: any = buildParseFormat('expense', ['A']).json_schema.schema;
    expect(exp.required.sort()).toEqual(['amount', 'category', 'confidence', 'currency', 'description', 'merchant']);
    expect(exp.properties.merchant.type).toEqual(['string', 'null']);
    const inc: any = buildParseFormat('income', ['A']).json_schema.schema;
    expect(inc.required).not.toContain('merchant');
    expect(Object.keys(inc.properties).sort()).toEqual(inc.required.sort());
  });
});

describe('CategorizationService.suggestFromHistory', () => {
  const row = { categoryId: 'c1', description: 'Salary ACME', category: { name: 'Salary' } };

  it('looks for an income among past incomes, not expenses', async () => {
    const prisma = {
      income: { findMany: jest.fn().mockResolvedValue([row, row, row]) },
      expense: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = Object.assign(Object.create(CategorizationService.prototype), { prisma }) as CategorizationService;

    const hit = await service.suggestFromHistory('acc-1', 'salary acme', 'income');
    expect(hit).toMatchObject({ categoryId: 'c1', categoryName: 'Salary' });
    expect(prisma.expense.findMany).not.toHaveBeenCalled();

    await service.suggestFromHistory('acc-1', 'salary acme');
    expect(prisma.expense.findMany).toHaveBeenCalledTimes(1);
  });

  it('parses an income with income history and income categories', async () => {
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ aiModel: null, currencyCode: 'PLN' }) },
      income: { findMany: jest.fn().mockResolvedValue([]) },
      expense: { findMany: jest.fn() },
      category: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const embeddingService = { matchCategory: jest.fn().mockResolvedValue(null) };
    const openai = { chat: { completions: { create: jest.fn().mockRejectedValue(new Error('stop')) } } };
    const service = Object.assign(Object.create(CategorizationService.prototype), {
      prisma,
      embeddingService,
      openai,
    }) as CategorizationService;

    await expect(service.parseIncomeFromText('salary 5000', 'u1', 'acc-1')).rejects.toThrow('stop');
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
    expect(embeddingService.matchCategory).toHaveBeenCalledWith('acc-1', 'salary 5000', undefined, 'income');
  });
});
