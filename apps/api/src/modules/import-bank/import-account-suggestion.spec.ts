import type { ImportRow } from '@budget/shared-types';
import { buildHistoryIndex, payeeKey, suggestAccount, suggestCategory, type HistoryRow } from './import-account-suggestion.util';
import { ImportAccountSuggestionService } from './import-account-suggestion.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import { loadChosenCategories } from './import-bank-category.util';
import { ImportBatchesService } from '../import-batches/import-batches.service';

const h = (accountId: string, merchant: string, over: Partial<HistoryRow> = {}): HistoryRow => ({
  kind: 'expense', accountId, userId: 'me', merchant, description: null, categoryId: null, ...over,
});

describe('account suggestion rules', () => {
  it('reads one payee from a statement line, a receipt and a typed name', () => {
    const key = payeeKey({ description: 'ZAKUP BIEDRONKA 1234 WARSZAWA' });
    expect(key).toBe('biedronka');
    expect(payeeKey({ merchant: 'Biedronka', description: 'Biedronka (29 items)' })).toBe(key);
    expect(payeeKey({ merchant: 'Bernardino', currencyCode: 'BRL' })).toBe('bernardino');
    expect(payeeKey({ description: '-' })).toBe('');
  });

  it('recognises a shop behind a branch, a city, a legal form or a bank tail', () => {
    const index = buildHistoryIndex([h('house', 'Castorama'), h('house', 'Centrum Budowlane Delvar S.C.'), h('house', 'Leroy')], 'me');
    const at = (description: string) => suggestAccount(index, 'expense', payeeKey({ description }));
    expect(at('CASTORAMA /GDAŃSK DATA TRANSAKCJI: 2026-12-24')).toBe('house');
    expect(at('Castorama Gdansk')).toBe('house');
    expect(at('Leroy Merlin 12')).toBe('house');
    expect(at('CENTRUM BUDOWLANE DELVAR GDANSK')).toBe('house');
    expect(at('Centrum Medyczne')).toBeNull();
    expect(at('Castor')).toBeNull();
    expect(payeeKey({ merchant: 'Świat Książki' })).toBe('swiat ksiazki');
  });

  it('one old record with a longer name does not outvote the shop itself', () => {
    const rows = [h('family', 'Castorama'), ...Array(9).fill(0).map(() => h('house', 'Castorama')), h('family', 'Castorama Gdansk III Kowale')];
    expect(suggestAccount(buildHistoryIndex(rows, 'me'), 'expense', 'castorama gdansk')).toBe('house');
  });

  it('an exact name with enough records is not diluted by its relatives', () => {
    const rows = [...Array(5).fill(0).map(() => h('work', 'Testbar')), ...Array(3).fill(0).map(() => h('family', 'Testbar Eats'))];
    expect(suggestAccount(buildHistoryIndex(rows, 'me'), 'expense', 'testbar eats')).toBe('family');
  });

  it('a rule learned from one correction yields to a clear majority, and wins without one', () => {
    const index = (n: number) => buildHistoryIndex(Array(n).fill(0).map(() => h('family', 'Lidl', { categoryId: 'food' })), 'me');
    expect(suggestCategory(index(5), 'family', 'expense', 'lidl', 'wine')).toBe('food');
    expect(suggestCategory(index(4), 'family', 'expense', 'lidl', 'wine')).toBe('wine');
    expect(suggestCategory(index(0), 'family', 'expense', 'lidl', 'wine')).toBe('wine');
  });

  it('a short run of one category does not outvote the usual one', () => {
    const rows = [...Array(7).fill('wine'), ...Array(20).fill('food')].map((categoryId) => h('family', 'Lidl', { categoryId }));
    expect(suggestCategory(buildHistoryIndex(rows, 'me'), 'family', 'expense', 'lidl')).toBe('food');
  });

  it('suggests an account only when it clearly dominates the latest records', () => {
    const index = (accounts: string[]) => buildHistoryIndex(accounts.map((a) => h(a, 'Castorama')), 'me');
    expect(suggestAccount(index(['house', 'house', 'family']), 'expense', 'castorama')).toBe('house');
    expect(suggestAccount(index(['house', 'family']), 'expense', 'castorama')).toBeNull();
    // Newest first: the last five records outvote an older habit.
    expect(suggestAccount(index([...Array(5).fill('house'), ...Array(20).fill('family')]), 'expense', 'castorama')).toBe('house');
    expect(suggestAccount(index([]), 'expense', 'castorama')).toBeNull();
  });

  it('decides the account from own records only, the category from any visible one', () => {
    const index = buildHistoryIndex(
      [
        h('family', 'Lidl', { userId: 'other', categoryId: 'food' }),
        h('house', 'Lidl', { userId: 'other', categoryId: 'secret', isPrivate: true }),
      ],
      'me',
    );
    expect(suggestAccount(index, 'expense', 'lidl')).toBeNull();
    expect(suggestCategory(index, 'family', 'expense', 'lidl')).toBe('food');
    expect(suggestCategory(index, 'house', 'expense', 'lidl')).toBeNull();
  });
});

const row = (idx: number, merchant: string, over: Partial<ImportRow> = {}): ImportRow => ({
  idx, kind: 'expense', date: '2026-12-20', amount: 10 + idx, currencyCode: 'PLN', description: merchant, merchant,
  externalRef: `ref-${idx}`, alreadyImported: false, ...over,
});
const cat = (id: string, accountId: string, type = 'expense') => ({
  id, name: id, icon: null, color: null, type, systemKey: null, nameCustomized: false, accountId, isSystem: false,
});
const account = (id: string, over: Record<string, unknown> = {}) => ({
  account: { id, name: id, type: 'shared', encryptionTier: 0, ...over },
});

function setup(o: { members?: unknown[]; history?: unknown[]; refs?: unknown[]; dated?: unknown[]; rules?: Record<string, Map<string, string>> } = {}) {
  const prisma = {
    accountMember: { findMany: jest.fn().mockResolvedValue(o.members ?? [account('family'), account('house')]) },
    category: { findMany: jest.fn().mockResolvedValue([cat('food', 'family'), cat('repairs', 'house'), cat('salary', 'house', 'income')]) },
    expense: {
      findMany: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve(where.externalRef ? o.refs ?? [] : where.date?.in ? (where.accountId === 'house' ? o.dated ?? [] : []) : o.history ?? []),
      ),
    },
    income: { findMany: jest.fn().mockResolvedValue([]) },
    currencyExchange: { findMany: jest.fn().mockResolvedValue([]) },
    accountTransfer: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const rules = { getRulesMap: jest.fn((id: string) => Promise.resolve(o.rules?.[id] ?? new Map())) };
  const service = new ImportAccountSuggestionService(prisma as never, new ImportBankDedupService(prisma as never), rules as never);
  const attach = (rows: ImportRow[], over = {}) => service.attach('family', 'me', { status: 'parsed', rows, ...over } as never);
  return { prisma, attach };
}

describe('ImportAccountSuggestionService', () => {
  it('suggests the usual account and a category of each account', async () => {
    const history = [h('house', 'Castorama', { categoryId: 'repairs' }), h('house', 'Castorama', { categoryId: 'repairs' })];
    const { attach } = setup({ history, rules: { family: new Map([['castorama', 'food']]) } });
    const res = await attach([row(0, 'Castorama'), row(1, 'Unknown shop')]);
    expect(res.rows![0]).toMatchObject({ suggestedAccountId: 'house', categorySuggestions: { house: 'repairs', family: 'food' } });
    expect(res.rows![1].suggestedAccountId).toBeUndefined();
    expect(res.accounts!.map((a) => a.id)).toEqual(['family', 'house']);
    expect(res.accounts![1].categories.map((c) => c.id)).toEqual(['repairs', 'salary']);
  });

  it('never suggests a category that is gone, archived or of the other type', async () => {
    const { attach } = setup({ history: [h('house', 'Castorama', { categoryId: 'salary' }), h('family', 'Castorama', { categoryId: 'gone' })] });
    expect((await attach([row(0, 'Castorama')])).rows![0].categorySuggestions).toBeUndefined();
  });

  it('points a line at the account an earlier import put it into, without blocking it', async () => {
    const { attach } = setup({ refs: [{ accountId: 'house', externalRef: 'ref-0', isDeleted: false, userId: 'me' }] });
    const res = await attach([row(0, 'Castorama'), row(1, 'Lidl')]);
    expect(res.rows![0]).toMatchObject({ alreadyImported: false, suggestedAccountId: 'house', duplicateAccountIds: ['house'] });
    expect(res.rows![1].suggestedAccountId).toBeUndefined();
  });

  it("another member's identical line, or a deleted one, only blocks that account", async () => {
    const { attach } = setup({
      refs: [
        { accountId: 'house', externalRef: 'ref-0', isDeleted: false, userId: 'other' },
        { accountId: 'house', externalRef: 'ref-1', isDeleted: true, userId: 'me' },
      ],
    });
    const rows = (await attach([row(0, 'Castorama'), row(1, 'Lidl')])).rows!;
    expect(rows.map((r) => [r.suggestedAccountId, r.duplicateAccountIds])).toEqual([[undefined, ['house']], [undefined, ['house']]]);
  });

  it('marks the account where the purchase was typed by hand', async () => {
    const dated = [{ id: 'e', date: new Date('2026-12-20'), amount: 10, currencyCode: 'PLN' }];
    const rows = (await setup({ dated }).attach([row(0, 'Castorama'), row(1, 'Lidl')])).rows!;
    expect(rows.map((r) => r.duplicateAccountIds)).toEqual([['house'], undefined]);
  });

  it('offers no trip, investment or encrypted account, and nothing at all to a viewer', async () => {
    const members = [account('family'), account('trip', { type: 'trip' }), account('inv', { type: 'investment' }), account('vault', { encryptionTier: 1 })];
    expect((await setup({ members }).attach([row(0, 'Lidl')])).accounts!.map((a) => a.id)).toEqual(['family']);
    expect((await setup({ members: [account('house')] }).attach([row(0, 'Lidl')])).accounts).toBeUndefined();
  });

  it("leaves another app's export and a failed lookup as they were", async () => {
    const { attach, prisma } = setup();
    expect((await attach([row(0, 'Lidl')], { detectedBankId: 'monefy' })).accounts).toBeUndefined();
    prisma.accountMember.findMany.mockRejectedValue(new Error('db'));
    expect((await attach([row(0, 'Lidl')])).rows).toHaveLength(1);
  });
});

describe('commit and undo across accounts', () => {
  it('accepts only categories the account can use', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'repairs', type: 'expense' }]);
    const res = await loadChosenCategories({ category: { findMany } } as never, 'house', [{ categoryId: 'repairs' }, { categoryId: 'foreign' }, {}]);
    expect(findMany.mock.calls[0][0].where).toEqual({ id: { in: ['repairs', 'foreign'] }, isDeleted: false, OR: [{ isSystem: true }, { accountId: 'house' }] });
    expect([...res]).toEqual([['repairs', 'expense']]);
  });

  function batches() {
    const count = () => jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      importBatch: {
        findFirst: jest.fn().mockResolvedValue({ id: 'b1', userId: 'me', groupId: 'g', status: 'committed', importedAt: new Date() }),
        findMany: jest.fn().mockResolvedValue([
          { id: 'b1', accountId: 'family', groupId: 'g', account: { name: 'Family' } },
          { id: 'b2', accountId: 'house', groupId: 'g', account: { name: 'House' } },
        ]),
        update: jest.fn(),
      },
      accountTransfer: { findMany: jest.fn().mockResolvedValue([]), updateMany: count() },
      expense: { updateMany: count() }, income: { updateMany: count() }, currencyExchange: { updateMany: count() },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    return { prisma, service: new ImportBatchesService(prisma as never) };
  }

  it('undo takes every account the importer split the statement into', async () => {
    const { prisma, service } = batches();
    await service.rollback('family', 'b1', 'me');
    expect(prisma.importBatch.update.mock.calls.map((c) => c[0].where.id)).toEqual(['b1', 'b2']);
    expect(prisma.importBatch.findMany.mock.calls[0][0].where).toMatchObject({
      userId: 'me', status: 'committed', account: { members: { some: { userId: 'me', role: { not: 'viewer' } } } },
    });
  });

  it('another member undoes only the shared account', async () => {
    const { prisma, service } = batches();
    await service.rollback('family', 'b1', 'other');
    expect(prisma.importBatch.update.mock.calls.map((c) => c[0].where.id)).toEqual(['b1']);
  });
});
