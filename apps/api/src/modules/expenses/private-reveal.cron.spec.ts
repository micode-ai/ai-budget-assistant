import { PrivateRevealCron } from './private-reveal.cron';

describe('PrivateRevealCron', () => {
  it('reveals every due expense in one run, batch by batch', async () => {
    const first = Array.from({ length: 500 }, (_, i) => ({ id: `e${String(i).padStart(3, '0')}`, accountId: 'a1' }));
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma: any = {
      expense: {
        findMany: jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce([{ id: 'e500', accountId: 'a2' }]),
        updateMany,
      },
      expenseItem: { updateMany: jest.fn() },
      expenseTag: { updateMany: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    const cache: any = { incr: jest.fn(), del: jest.fn(), delByPrefix: jest.fn() };

    await new PrivateRevealCron(prisma, cache).reveal(new Date('2026-12-29T10:00:00Z'));

    expect(prisma.expense.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.expense.findMany.mock.calls[1][0].where.id).toEqual({ gt: 'e499' });
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(updateMany.mock.calls[1][0]).toMatchObject({ where: { id: { in: ['e500'] } }, data: { isPrivate: false, privateUntil: null } });
  });
});
