import { Prisma } from '@prisma/client';
import { PolicyRecordsService } from './policy-records.service';

const policy = { id: 's1', policyType: 'health', currencyCode: 'PLN' };
const claimRow = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  date: new Date('2026-05-01'),
  amount: 100,
  currencyCode: 'PLN',
  status: 'sent',
  note: null,
  income: null,
  ...over,
});

function setup({ tier = 0, sub = policy as object | null } = {}) {
  const prisma = {
    userSubscription: { findFirst: jest.fn().mockResolvedValue(sub) },
    account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: tier }) },
    policyDocument: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
    },
    insuranceClaim: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue({ id: 'c1', status: 'paid' }),
      create: jest.fn().mockResolvedValue(claimRow()),
      update: jest.fn().mockResolvedValue(claimRow()),
    },
    expense: { findMany: jest.fn().mockResolvedValue([]) },
    income: { findFirst: jest.fn().mockResolvedValue({ id: 'inc-server' }) },
  };
  const rates = { getRates: jest.fn().mockResolvedValue({ rates: { EUR: 0.25 } }) };
  return { prisma, service: new PolicyRecordsService(prisma as any, rates as any) };
}

const file = { name: 'p.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('x').toString('base64') };

describe('PolicyRecordsService', () => {
  it('totals premiums against claims in the caller currency, preferring the linked income', async () => {
    const { prisma, service } = setup();
    prisma.expense.findMany.mockResolvedValue([{ amount: 300, currencyCode: 'PLN' }, { amount: 25, currencyCode: 'EUR' }]);
    const income = { id: 'i', amount: 80, currencyCode: 'PLN', date: new Date('2026-06-01'), description: null, isDeleted: false, encryptedPayload: null };
    prisma.insuranceClaim.findMany.mockResolvedValue([
      claimRow({ status: 'paid', income }),
      claimRow({ status: 'paid', amount: 50, income: { ...income, isDeleted: true } }),
      claimRow({ amount: 40 }),
      claimRow({ status: 'rejected', amount: 999 }),
    ]);

    const record = await service.record('acc', 's1', 'PLN');

    expect(record.totals).toEqual({
      currencyCode: 'PLN',
      premiumsPaid: 400,
      claimsReceived: 130,
      claimsPending: 40,
      fxApproximate: false,
    });
    expect(record.claims[1].income).toBeNull();
    expect(prisma.expense.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'acc', userSubscriptionId: 's1', isPlanned: false });
  });

  it('flags an amount with no rate and hides premiums on a tier 2 account', async () => {
    const { prisma, service } = setup();
    prisma.insuranceClaim.findMany.mockResolvedValue([claimRow({ currencyCode: 'CHF' })]);
    expect((await service.record('acc', 's1', 'PLN')).totals).toMatchObject({ claimsPending: 0, fxApproximate: true });

    const enc = setup({ tier: 2 });
    const record = await enc.service.record('acc', 's1', 'PLN');
    expect(record.totals.premiumsPaid).toBeNull();
    expect(record.encrypted).toBe(true);
  });

  it('resolves the subscription inside the account and refuses a non-policy', async () => {
    const missing = setup({ sub: null });
    await expect(missing.service.record('acc', 's1', 'PLN')).rejects.toThrow('Subscription not found');
    expect(missing.prisma.userSubscription.findFirst.mock.calls[0][0].where).toEqual({ id: 's1', accountId: 'acc' });

    const plain = setup({ sub: { ...policy, policyType: null } });
    await expect(plain.service.addDocument('acc', 's1', file)).rejects.toThrow('not_a_policy');
    await expect(plain.service.addClaim('acc', 's1', { date: '2026-05-01', amount: 1 })).rejects.toThrow('not_a_policy');
  });

  it('refuses files and notes on an encrypted account but still logs the claim', async () => {
    const { prisma, service } = setup({ tier: 1 });
    await expect(service.addDocument('acc', 's1', file)).rejects.toThrow('documents_encrypted');
    await expect(service.addClaim('acc', 's1', { date: '2026-05-01', amount: 1, note: 'x-ray' })).rejects.toThrow('claim_note_encrypted');
    await service.addClaim('acc', 's1', { date: '2026-05-01', amount: 1 });
    expect(prisma.insuranceClaim.create).toHaveBeenCalledTimes(1);
  });

  it('caps the files and scopes a file id to its policy', async () => {
    const { prisma, service } = setup();
    prisma.policyDocument.count.mockResolvedValue(5);
    await expect(service.addDocument('acc', 's1', file)).rejects.toThrow('documents_limit');
    await expect(service.getDocument('acc', 's1', 'd9')).rejects.toThrow('Document not found');
    expect(prisma.policyDocument.findFirst.mock.calls[0][0].where).toEqual({ id: 'd9', subscriptionId: 's1' });
  });

  it('writes the resolved income id, only on a paid claim', async () => {
    const { prisma, service } = setup();
    await service.addClaim('acc', 's1', { date: '2026-05-01', amount: 1, status: 'paid', incomeId: 'local-1' });
    expect(prisma.insuranceClaim.create.mock.calls[0][0].data).toMatchObject({ incomeId: 'inc-server', currencyCode: 'PLN' });
    expect(prisma.income.findFirst.mock.calls[0][0].where).toMatchObject({ accountId: 'acc', OR: [{ id: 'local-1' }, { clientId: 'local-1' }] });

    await service.addClaim('acc', 's1', { date: '2026-05-01', amount: 1, incomeId: 'local-1' });
    expect(prisma.insuranceClaim.create.mock.calls[1][0].data.incomeId).toBeNull();

    await service.updateClaim('acc', 's1', 'c1', { status: 'rejected' });
    expect(prisma.insuranceClaim.update.mock.calls[0][0].data).toEqual({ status: 'rejected', incomeId: null });
  });

  it('refuses an unknown income and one already linked to another claim', async () => {
    const { prisma, service } = setup();
    prisma.income.findFirst.mockResolvedValueOnce(null);
    await expect(service.updateClaim('acc', 's1', 'c1', { incomeId: 'foreign' })).rejects.toThrow('unknown_income');

    prisma.insuranceClaim.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: '5' }),
    );
    await expect(service.updateClaim('acc', 's1', 'c1', { incomeId: 'x' })).rejects.toThrow('claim_income_used');
  });
});
