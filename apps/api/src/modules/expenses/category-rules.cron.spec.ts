import { CategoryRulesCron } from './category-rules.cron';

/* eslint-disable @typescript-eslint/no-explicit-any */

describe('CategoryRulesCron', () => {
  it('runs every kind of rule even when one cannot list its accounts', async () => {
    const prisma: any = {
      child: { findMany: jest.fn().mockRejectedValue(new Error('down')) },
      vehicle: { findMany: jest.fn().mockResolvedValue([]) },
      pet: { findMany: jest.fn().mockResolvedValue([]) },
    };
    await expect(new CategoryRulesCron(prisma).run()).resolves.toBeUndefined();
    expect(prisma.vehicle.findMany).toHaveBeenCalled();
    expect(prisma.pet.findMany).toHaveBeenCalled();
  });
});
