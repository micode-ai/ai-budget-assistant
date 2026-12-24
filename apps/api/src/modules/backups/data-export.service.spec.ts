import { PassThrough } from 'stream';
import { BackupsService } from './backups.service';
import { ownExchanges } from './data-export-records';
import { DataExportService, DATA_EXPORT_PER_HOUR, safeName } from './data-export.service';

/** Every model answers empty unless a test overrides the method. */
function mockPrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  const models: Record<string, any> = {};
  return new Proxy(models, {
    get(_t, model: string) {
      models[model] ??= new Proxy({ ...(overrides[model] ?? {}) } as Record<string, jest.Mock>, {
        get(methods, method: string) {
          methods[method] ??= jest.fn().mockResolvedValue(method === 'findMany' ? [] : null);
          return methods[method];
        },
      });
      return models[model];
    },
  }) as any;
}

const membership = (id: string, ownerId: string) => ({
  role: ownerId === 'me' ? 'owner' : 'viewer',
  account: { id, name: `Acc ${id}`, type: 'personal', currencyCode: 'EUR', ownerId, isActive: true, encryptionTier: 0 },
});

function setup(hits = 1) {
  const prisma = mockPrisma({
    accountMember: { findMany: jest.fn().mockResolvedValue([membership('own', 'me'), membership('shared', 'other')]) },
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionEnabled: false, encryptionTier: 0 }) },
    expense: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(
          where.accountId === 'own'
            ? [{ id: 'e1', amount: 12.5, currencyCode: 'EUR', date: new Date('2026-01-02'), merchant: '=cmd', categoryId: null }]
            : [],
        ),
      ),
    },
  });
  const cache = { incrementWindow: jest.fn().mockResolvedValue(hits) };
  const service = new DataExportService(prisma, cache as any, new BackupsService(prisma));
  return { prisma, cache, service };
}

async function run(service: DataExportService, includeReceipts = false): Promise<string> {
  const plan = await service.prepare('me');
  const out = new PassThrough();
  const chunks: Buffer[] = [];
  out.on('data', (c) => chunks.push(c));
  await service.stream(plan, includeReceipts, out);
  return Buffer.concat(chunks).toString('utf8');
}

describe('DataExportService', () => {
  it('puts the profile, records, CSV and one backup per account into the archive', async () => {
    const zip = await run(setup().service);

    for (const name of ['README.txt', 'profile.json', 'user-data.json', 'transactions.csv']) expect(zip).toContain(name);
    expect(zip).toContain('accounts/Acc-own_own/backup.json');
    expect(zip).toContain('accounts/Acc-shared_shared/backup.json');
    // Formula injection is neutralised.
    expect(zip).toContain("Acc own,expense,2026-01-02,12.5,EUR,,'=cmd");
  });

  it('reads only the caller’s own rows, and no children, from an account they do not own', async () => {
    const { prisma, service } = setup();
    await run(service);

    for (const model of ['expense', 'income', 'budget', 'walletBalance', 'currencyExchange']) {
      const wheres = prisma[model].findMany.mock.calls.map((c: any[]) => c[0].where);
      expect(wheres.find((w: any) => w.accountId === 'shared').userId).toBe('me');
      expect(wheres.find((w: any) => w.accountId === 'own').userId).toBeUndefined();
    }
    expect(prisma.child.findMany.mock.calls.map((c: any[]) => c[0].where.accountId)).toEqual(['own']);
    // Author-less models are limited to owned accounts.
    expect(prisma.userSubscription.findMany).toHaveBeenCalledWith({ where: { accountId: { in: ['own'] } } });
  });

  it('carries budget limits, list templates, trip shares and bill splits, without the split tokens', async () => {
    const { prisma, service } = setup();
    prisma.budgetCategory.findMany.mockResolvedValue([{ id: 'limit-row' }]);
    prisma.shoppingListTemplate.findMany.mockResolvedValue([{ id: 'template-row' }]);
    prisma.tripExpenseShare.findMany.mockResolvedValue([{ id: 'share-row' }]);
    prisma.receiptSplitParticipant.findMany.mockResolvedValue([
      { id: 'split-row', token: 'guest-secret', groupToken: 'group-secret', flags: [] },
    ]);
    const zip = await run(service);

    for (const id of ['limit-row', 'template-row', 'share-row', 'split-row']) expect(zip).toContain(id);
    expect(zip).not.toContain('guest-secret');
    expect(zip).not.toContain('group-secret');
  });

  it('never selects credentials into the profile', async () => {
    const { prisma, service } = setup();
    await run(service);

    const select = prisma.user.findUnique.mock.calls[0][0].select;
    const suspicious = Object.keys(select).filter((k) => /password|code$|token|expires|secret/i.test(k));
    // Both are ordinary profile fields; anything new that matches needs a look.
    expect(suspicious.sort()).toEqual(['currencyCode', 'referralCode']);
  });

  it('keeps only the caller’s messages in another user’s conversation', async () => {
    const { prisma, service } = setup();
    prisma.chatConversation.findMany.mockResolvedValue([
      {
        id: 'c1', userId: 'other', messages: [
          { role: 'user', content: 'theirs-secret', senderUserId: 'other' },
          { role: 'assistant', content: 'reply-to-them', senderUserId: null },
          { role: 'user', content: 'my-question', senderUserId: 'me' },
        ], title: 'their-title',
      },
    ]);
    const zip = await run(service);

    expect(zip).toContain('my-question');
    expect(zip).not.toContain('theirs-secret');
    expect(zip).not.toContain('reply-to-them');
    expect(zip).not.toContain('their-title');
  });

  it('drops replies to other members’ prompts from the caller’s shared conversation', () => {
    const kept = ownExchanges(
      [
        { role: 'user', content: 'mine', senderUserId: 'me' },
        { role: 'assistant', content: 'to-me', senderUserId: null },
        { role: 'user', content: 'theirs', senderUserId: 'other' },
        { role: 'assistant', content: 'to-them', senderUserId: null },
      ],
      'me',
      'me',
    );
    expect(kept.map((m) => m.content)).toEqual(['mine', 'to-me']);
  });

  it('gives a non-owner only the categories their rows use, and no search vectors', async () => {
    const { prisma, service } = setup();
    prisma.expense.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.accountId === 'shared' ? [{ id: 'e2', amount: 1, date: new Date(), categoryId: 'child' }] : []),
    );
    prisma.category.findMany.mockResolvedValue([
      { id: 'parent', name: 'used-parent' },
      { id: 'child', name: 'used-child', parentId: 'parent', embedding: [0.5] },
      { id: 'x', name: 'unrelated' },
    ]);
    const zip = await run(service);
    const shared = zip.slice(zip.indexOf('accounts/Acc-shared_shared/backup.json')).split('PK')[0];

    expect(shared).toContain('used-parent');
    expect(shared).toContain('used-child');
    expect(shared).not.toContain('unrelated');
    expect(zip).not.toContain('embedding');
  });

  it('adds receipt files only on request', async () => {
    const { prisma, service } = setup();
    prisma.expense.findFirst.mockResolvedValue({
      receiptImage: Buffer.from('img'), receiptMimeType: 'image/png', receiptParts: [], documents: [],
    });
    expect(await run(service)).not.toContain('/receipts/');

    prisma.expense.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.OR && where.accountId === 'own' ? [{ id: 'e1', date: new Date('2026-01-02') }] : []),
    );
    expect(await run(service, true)).toContain('accounts/Acc-own_own/receipts/2026-01-02_e1.png');
  });

  it('exports only the caller own income files, in every account', async () => {
    const { prisma, service } = setup();
    prisma.incomeDocument.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(where.income.accountId === 'own' ? [{ id: 'doc1', sizeBytes: 3, income: { date: new Date('2026-01-03') } }] : []),
    );
    prisma.incomeDocument.findFirst.mockResolvedValue({ name: 'payslip.pdf', data: Buffer.from('pdf') });

    expect(await run(service, true)).toContain('accounts/Acc-own_own/income-documents/2026-01-03_doc1_payslip.pdf');
    for (const [{ where }] of prisma.incomeDocument.findMany.mock.calls) expect(where.income.userId).toBe('me');
  });

  it('rejects past the hourly limit and fails closed without Redis', async () => {
    await expect(setup(DATA_EXPORT_PER_HOUR + 1).service.prepare('me')).rejects.toMatchObject({ status: 429 });

    const { cache, service } = setup();
    cache.incrementWindow.mockRejectedValue(new Error('down'));
    await expect(service.prepare('me')).rejects.toMatchObject({ status: 503 });
  });

  it('runs one export at a time and frees the slot when the client goes away', async () => {
    const { service } = setup();
    const first = await service.prepare('me');
    await expect(service.prepare('me')).rejects.toMatchObject({ status: 429 });

    // Nothing reads this stream, so the writer waits on backpressure until it is destroyed.
    const stalled = new PassThrough({ highWaterMark: 1 });
    const running = service.stream(first, false, stalled);
    setImmediate(() => stalled.destroy());
    await expect(running).rejects.toThrow('client disconnected');

    await expect(service.prepare('me')).resolves.toBeDefined();
  });
});

describe('safeName', () => {
  it('keeps non-Latin names and drops path characters', () => {
    expect(safeName('../Семья/2026', 'account')).toBe('Семья-2026');
    expect(safeName('///', 'account')).toBe('account');
  });
});
