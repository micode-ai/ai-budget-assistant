import { TransactionRevisionsService } from './transaction-revisions.service';

describe('TransactionRevisionsService.list', () => {
  it('names global categories as well as the account ones', async () => {
    const prisma: any = {
      transactionRevision: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'r1', userId: 'u1', user: { name: 'Anna' }, createdAt: new Date(), changes: { categoryId: { from: 'global', to: 'own' } } },
        ]),
      },
      category: { findMany: jest.fn().mockResolvedValue([{ id: 'global', name: 'Food' }, { id: 'own', name: 'Pets' }]) },
    };
    const rows = await new TransactionRevisionsService(prisma).list('a1', 'income', 'i1');
    expect(prisma.category.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['global', 'own'] },
      OR: [{ accountId: 'a1' }, { accountId: null }],
    });
    expect(rows[0].changes.categoryId).toEqual({ from: 'Food', to: 'Pets' });
  });
});
