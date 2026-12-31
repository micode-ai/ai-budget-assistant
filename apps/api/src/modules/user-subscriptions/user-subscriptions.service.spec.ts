import { NotFoundException } from '@nestjs/common';
import { UserSubscriptionsService } from './user-subscriptions.service';

function makeSub(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sub-1',
    accountId: 'acc-1',
    name: 'Netflix',
    amount: 15.99,
    currencyCode: 'USD',
    billingCycle: 'monthly',
    nextRenewalDate: new Date('2026-07-01'),
    categoryId: null,
    notes: null,
    detectedFrom: null,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  };
}

function makeService(overrides: {
  findMany?: jest.Mock;
  findFirst?: jest.Mock;
  create?: jest.Mock;
  update?: jest.Mock;
  delete?: jest.Mock;
} = {}) {
  const prisma: any = {
    userSubscription: {
      findMany: overrides.findMany ?? jest.fn().mockResolvedValue([]),
      findFirst: overrides.findFirst ?? jest.fn().mockResolvedValue(null),
      create: overrides.create ?? jest.fn().mockResolvedValue(makeSub()),
      update: overrides.update ?? jest.fn().mockResolvedValue(makeSub()),
      delete: overrides.delete ?? jest.fn().mockResolvedValue(makeSub()),
    },
  };
  const service = new UserSubscriptionsService(prisma, {} as any);
  return { service, prisma };
}

describe('computeMonthlyEquivalent (via returned monthlyEquivalent)', () => {
  it('monthly: returns amount unchanged', async () => {
    const { service } = makeService({
      findMany: jest.fn().mockResolvedValue([makeSub({ amount: 12, billingCycle: 'monthly' })]),
    });
    const [s] = await service.findAll('acc-1');
    expect(s.monthlyEquivalent).toBe(12);
  });

  it('yearly: divides by 12', async () => {
    const { service } = makeService({
      findMany: jest.fn().mockResolvedValue([makeSub({ amount: 120, billingCycle: 'yearly' })]),
    });
    const [s] = await service.findAll('acc-1');
    expect(s.monthlyEquivalent).toBe(10);
  });

  it('quarterly: divides by 3', async () => {
    const { service } = makeService({
      findMany: jest.fn().mockResolvedValue([makeSub({ amount: 30, billingCycle: 'quarterly' })]),
    });
    const [s] = await service.findAll('acc-1');
    expect(s.monthlyEquivalent).toBe(10);
  });

  it('weekly: multiplies by 52/12 and rounds to 2dp', async () => {
    const { service } = makeService({
      findMany: jest.fn().mockResolvedValue([makeSub({ amount: 10, billingCycle: 'weekly' })]),
    });
    const [s] = await service.findAll('acc-1');
    // 10 * (52/12) = 43.333... → rounded to 43.33
    expect(s.monthlyEquivalent).toBe(43.33);
  });
});

describe('create', () => {
  it('creates and returns mapped subscription', async () => {
    const created = makeSub({ name: 'Spotify', amount: 9.99 });
    const { service, prisma } = makeService({ create: jest.fn().mockResolvedValue(created) });

    const result = await service.create('acc-1', {
      name: 'Spotify',
      amount: 9.99,
      currencyCode: 'USD',
      billingCycle: 'monthly',
      nextRenewalDate: '2026-07-01',
    } as any);

    expect(prisma.userSubscription.create).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('Spotify');
    expect(result.amount).toBe(9.99);
    expect(result.monthlyEquivalent).toBe(9.99);
  });
});

describe('update', () => {
  it('throws NotFoundException when subscription not found', async () => {
    const { service } = makeService({ findFirst: jest.fn().mockResolvedValue(null) });
    await expect(service.update('acc-1', 'sub-missing', { name: 'X' })).rejects.toThrow(NotFoundException);
  });

  it('applies partial update with only provided fields', async () => {
    const existing = makeSub();
    const updated = makeSub({ name: 'Updated' });
    const { service, prisma } = makeService({
      findFirst: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue(updated),
    });

    await service.update('acc-1', 'sub-1', { name: 'Updated' });

    const call = prisma.userSubscription.update.mock.calls[0][0];
    expect(call.data.name).toBe('Updated');
    expect(call.data).not.toHaveProperty('amount');
  });

  it('explicitly sets categoryId to null when dto contains categoryId: null', async () => {
    const existing = makeSub({ categoryId: 'cat-1' });
    const updated = makeSub({ categoryId: null });
    const { service, prisma } = makeService({
      findFirst: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue(updated),
    });

    await service.update('acc-1', 'sub-1', { categoryId: null } as any);

    const call = prisma.userSubscription.update.mock.calls[0][0];
    expect(call.data).toHaveProperty('categoryId');
    expect(call.data.categoryId).toBeNull();
  });
});

describe('remove', () => {
  it('throws NotFoundException when subscription not found', async () => {
    const { service } = makeService({ findFirst: jest.fn().mockResolvedValue(null) });
    await expect(service.remove('acc-1', 'sub-missing')).rejects.toThrow(NotFoundException);
  });

  it('deletes and returns success', async () => {
    const existing = makeSub();
    const { service, prisma } = makeService({
      findFirst: jest.fn().mockResolvedValue(existing),
      delete: jest.fn().mockResolvedValue(existing),
    });

    const result = await service.remove('acc-1', 'sub-1');
    expect(prisma.userSubscription.delete).toHaveBeenCalledWith({ where: { id: 'sub-1' } });
    expect(result).toEqual({ success: true });
  });
});

describe('cancelledAt (savings tally, ABA-996)', () => {
  it('stamps the end date when an active row is cancelled', async () => {
    const findFirst = jest.fn().mockResolvedValue(makeSub());
    const { service, prisma } = makeService({ findFirst });
    await service.update('acc-1', 'sub-1', { isActive: false });
    const data = prisma.userSubscription.update.mock.calls[0][0].data;
    expect(data.cancelledAt).toBeInstanceOf(Date);
  });

  it('uses an explicit end date', async () => {
    const { service, prisma } = makeService({ findFirst: jest.fn().mockResolvedValue(makeSub()) });
    await service.update('acc-1', 'sub-1', { isActive: false, cancelledAt: '2026-11-05' });
    expect(prisma.userSubscription.update.mock.calls[0][0].data.cancelledAt).toEqual(new Date('2026-11-05'));
  });

  it('clears it on re-activation', async () => {
    const findFirst = jest.fn().mockResolvedValue(makeSub({ isActive: false, cancelledAt: new Date('2026-11-05') }));
    const { service, prisma } = makeService({ findFirst });
    await service.update('acc-1', 'sub-1', { isActive: true });
    expect(prisma.userSubscription.update.mock.calls[0][0].data.cancelledAt).toBeNull();
  });

  it('leaves it alone on unrelated edits', async () => {
    const { service, prisma } = makeService({ findFirst: jest.fn().mockResolvedValue(makeSub({ isActive: false })) });
    await service.update('acc-1', 'sub-1', { name: 'X' });
    expect('cancelledAt' in prisma.userSubscription.update.mock.calls[0][0].data).toBe(false);
  });
});

describe('insuranceSummary', () => {
  const run = async (policies: unknown[], incomes: unknown[]) => {
    const prisma: any = {
      userSubscription: { findMany: jest.fn().mockResolvedValue(policies) },
      income: { findMany: jest.fn().mockResolvedValue(incomes) },
    };
    const fx: any = { getRates: jest.fn().mockResolvedValue({ rates: { EUR: 0.5 } }) };
    return new UserSubscriptionsService(prisma, fx).insuranceSummary('acc-1', 'PLN');
  };

  it('annualises premiums, converts them and relates them to income', async () => {
    const r = await run(
      [
        makeSub({ amount: 100, currencyCode: 'PLN', billingCycle: 'monthly', policyType: 'life' }),
        makeSub({ amount: 300, currencyCode: 'EUR', billingCycle: 'yearly', policyType: 'home' }),
      ],
      [{ amount: 36000, currencyCode: 'PLN' }],
    );
    expect(r).toMatchObject({ yearlyTotal: 1800, policyCount: 2, incomeShare: 5, fxApproximate: false });
  });

  it('excludes unknown currencies and gives no share against partial income', async () => {
    const r = await run(
      [makeSub({ amount: 100, currencyCode: 'CHF', billingCycle: 'yearly', policyType: 'car' })],
      [{ amount: 10, currencyCode: 'PLN' }, { amount: 10, currencyCode: 'CHF' }],
    );
    expect(r).toMatchObject({ yearlyTotal: 0, excludedCount: 1, incomeShare: null, fxApproximate: true });
  });
});

describe('re-activating a cancelled subscription (ABA-1010)', () => {
  const patch = async (row: Record<string, unknown>, dto: Record<string, unknown>) => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-22T10:00:00Z'));
    try {
      const { service, prisma } = makeService({ findFirst: jest.fn().mockResolvedValue(makeSub(row)) });
      await service.update('acc-1', 'sub-1', dto as any);
      return prisma.userSubscription.update.mock.calls[0][0].data.nextRenewalDate?.toISOString().slice(0, 10);
    } finally {
      jest.useRealTimers();
    }
  };

  it('moves a past renewal date to the next one, skipping the cancelled months', async () => {
    expect(await patch({ isActive: false, nextRenewalDate: new Date('2026-07-05') }, { isActive: true })).toBe('2027-01-05');
  });

  it('keeps today and future dates', async () => {
    expect(await patch({ isActive: false, nextRenewalDate: new Date('2026-12-22') }, { isActive: true })).toBe('2026-12-22');
    expect(await patch({ isActive: false, nextRenewalDate: new Date('2027-03-01') }, { isActive: true })).toBe('2027-03-01');
  });

  it('leaves an already active subscription alone, so a missed cron run still catches up', async () => {
    expect(await patch({ isActive: true, nextRenewalDate: new Date('2026-12-20') }, { isActive: true })).toBeUndefined();
  });
});

describe('vehicle link on a car policy', () => {
  const car = makeSub({ policyType: 'car', policyRenewalDate: null, vehicleId: 'v1' });
  function setup(vehicle: unknown, existing: unknown = car) {
    const made = makeService({ findFirst: jest.fn().mockResolvedValue(existing) });
    made.prisma.vehicle = { findFirst: jest.fn().mockResolvedValue(vehicle) };
    return made;
  }

  it('links only a live vehicle of this account', async () => {
    const { service, prisma } = setup({ id: 'v1' });
    await service.update('acc-1', 'sub-1', { vehicleId: 'v1' });
    expect(prisma.vehicle.findFirst.mock.calls[0][0].where).toEqual({ id: 'v1', accountId: 'acc-1', isDeleted: false });
    expect(prisma.userSubscription.update.mock.calls[0][0].data.vehicleId).toBe('v1');
  });

  it('refuses a vehicle of another account and a row that is not a car policy', async () => {
    await expect(setup(null).service.update('acc-1', 'sub-1', { vehicleId: 'x' })).rejects.toThrow('Unknown vehicle');
    await expect(setup({ id: 'v1' }, makeSub()).service.update('acc-1', 'sub-1', { vehicleId: 'v1' })).rejects.toThrow(
      'Only a car policy',
    );
  });

  it('unlinks on null and when the policy stops being a car policy', async () => {
    const a = setup({ id: 'v1' });
    await a.service.update('acc-1', 'sub-1', { vehicleId: null });
    expect(a.prisma.userSubscription.update.mock.calls[0][0].data.vehicleId).toBeNull();
    const b = setup({ id: 'v1' });
    await b.service.update('acc-1', 'sub-1', { policyType: 'home' });
    expect(b.prisma.userSubscription.update.mock.calls[0][0].data.vehicleId).toBeNull();
  });
});

describe('the day of the charge (ABA-1129)', () => {
  const saved = async (dto: Record<string, unknown>) => {
    const existing = makeSub({ nextRenewalDate: new Date('2027-02-28'), renewalDay: 31 });
    const { service, prisma } = makeService({ findFirst: jest.fn().mockResolvedValue(existing) });
    await service.update('acc-1', 'sub-1', dto);
    return prisma.userSubscription.update.mock.calls[0][0].data;
  };

  it('stays when the edit form sends the same date back', async () => {
    expect(await saved({ amount: 20, nextRenewalDate: '2027-02-28' })).not.toHaveProperty('renewalDay');
  });

  it('is forgotten when the user picks another date', async () => {
    expect(await saved({ nextRenewalDate: '2027-02-27' })).toMatchObject({ renewalDay: null });
  });

  it('survives a pause, and a weekly subscription keeps none', async () => {
    const past = { isActive: false, nextRenewalDate: new Date('2020-02-29') };
    const resume = async (row: Record<string, unknown>) => {
      const { service, prisma } = makeService({ findFirst: jest.fn().mockResolvedValue(makeSub({ ...past, ...row })) });
      await service.update('acc-1', 'sub-1', { isActive: true });
      return prisma.userSubscription.update.mock.calls[0][0].data.renewalDay;
    };
    expect(await resume({ renewalDay: 31 })).toBe(31);
    expect(await resume({ billingCycle: 'weekly' })).toBeNull();
  });
});
