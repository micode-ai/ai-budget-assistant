import type { Prisma } from '@prisma/client';
import { writeCreateSplits } from './expense-create-writes.util';

const splits = [{ categoryId: 'c1', amount: 6, percentage: 60 }, { categoryId: 'c2', amount: 4, percentage: 40 }];

function txWith(liveSplits: number) {
  const expenseCategorySplit = { count: jest.fn().mockResolvedValue(liveSplits), createMany: jest.fn() };
  return { tx: { expenseCategorySplit } as unknown as Prisma.TransactionClient, expenseCategorySplit };
}

describe('writeCreateSplits on a repeated create', () => {
  const resolve = async (id: string) => id;

  it('does not double a split that already landed', async () => {
    const { tx, expenseCategorySplit } = txWith(2);
    await writeCreateSplits(tx, 'e1', splits, false, resolve);
    expect(expenseCategorySplit.createMany).not.toHaveBeenCalled();
  });

  it('writes the split when the row has none', async () => {
    const { tx, expenseCategorySplit } = txWith(0);
    await writeCreateSplits(tx, 'e1', splits, false, resolve);
    expect(expenseCategorySplit.createMany).toHaveBeenCalledTimes(1);
  });
});
