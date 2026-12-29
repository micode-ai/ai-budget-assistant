import type { UtilityDocumentReading } from '@budget/shared-types';
import { BotReceiptUtilityService, utilityReadingInput } from './bot-receipt-utility';

const BILL = {
  type: 'bill', kind: 'electricity', consumption: 85, unit: 'kwh', periodStart: '2026-11-12', periodEnd: '2026-12-12',
  meterFrom: 100, meterTo: 185, fixedCost: 39.66, bill: { currencyCode: 'PLN', provider: 'Power Ltd' }, payments: [],
} as unknown as UtilityDocumentReading;
const PLAN = {
  ...BILL, type: 'payment_plan', kind: 'gas',
  payments: [{ dueDate: '2020-01-01', amount: 474 }, { dueDate: '2999-01-01', amount: 691 }],
} as UtilityDocumentReading;
const FALLBACK = { name: 'Shop', currencyCode: 'EUR' };

function setup(over: { role?: string | null; repeat?: boolean; createFails?: boolean } = {}) {
  const store = new Map<string, unknown>();
  const cache = {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
    del: jest.fn(async (k: string) => void store.delete(k)),
    setIfAbsent: jest.fn(async (k: string) => (store.has(k) ? false : (store.set(k, 1), true))),
  };
  const documents = { read: jest.fn().mockResolvedValue(BILL) };
  const utilities = { upsert: jest.fn().mockResolvedValue({}) };
  const installments = { create: over.createFails ? jest.fn().mockRejectedValue(new Error('x')) : jest.fn().mockResolvedValue({}) };
  const usage = { trackAiUsage: jest.fn().mockResolvedValue(undefined), refundAiUsage: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Europe/Warsaw' }) },
    accountMember: { findFirst: jest.fn().mockResolvedValue(over.role === null ? null : { role: over.role ?? 'editor' }) },
    category: { findFirst: jest.fn().mockResolvedValue({ id: 'bills' }) },
    expense: { findFirst: jest.fn().mockResolvedValue(over.repeat ? { id: 'e1' } : null) },
  };
  const svc = new BotReceiptUtilityService(
    documents as never, utilities as never, installments as never, usage as never, prisma as never, cache as never,
  );
  return { svc, documents, utilities, installments, usage, prisma };
}
const FILE = { userId: 'u1', accountId: 'a1', base64: 'eA==', mimeType: 'application/pdf' };
const OWNER = { userId: 'u1', accountId: 'a1' };

describe('utilityReadingInput', () => {
  it('drops a fixed part in another currency or not below the amount paid', () => {
    expect(utilityReadingInput(BILL, { amount: 133.1, currencyCode: 'PLN' })).toMatchObject({ consumption: 85, unit: 'kwh', fixedCost: 39.66 });
    expect(utilityReadingInput(BILL, { amount: 133.1, currencyCode: 'EUR' })?.fixedCost).toBeNull();
    expect(utilityReadingInput(BILL, { amount: 39.66, currencyCode: 'PLN' })?.fixedCost).toBeNull();
  });

  it('is null without a consumption, a unit or a kind', () => {
    for (const patch of [{ consumption: null }, { unit: null }, { kind: null }, { type: 'other' }]) {
      expect(utilityReadingInput({ ...BILL, ...patch } as UtilityDocumentReading, { amount: 10, currencyCode: 'PLN' })).toBeNull();
    }
  });
});

describe('BotReceiptUtilityService', () => {
  it('charges one request and gives it back when the read fails', async () => {
    const { svc, documents, usage } = setup();
    await expect(svc.read(FILE)).resolves.toBe(BILL);
    expect(usage.refundAiUsage).not.toHaveBeenCalled();
    documents.read.mockRejectedValue(new Error('x'));
    await expect(svc.read(FILE)).resolves.toBeNull();
    expect(usage.refundAiUsage).toHaveBeenCalledWith('u1', 'utility_doc', 1, 'a1');
  });

  it('reads nothing once the AI limit is reached', async () => {
    const { svc, documents, usage } = setup();
    usage.trackAiUsage.mockRejectedValue(new Error('limit'));
    await expect(svc.read(FILE)).resolves.toBeNull();
    expect(documents.read).not.toHaveBeenCalled();
  });

  it('creates the plan once, past rows paid, in the bills category', async () => {
    const { svc, installments } = setup({ repeat: true });
    const { offerId } = (await svc.createPlanOffer(OWNER, PLAN, FALLBACK))!;
    await expect(svc.createPlan(offerId, 'u1')).resolves.toMatchObject({ status: 'created', repeats: true });
    expect(installments.create).toHaveBeenCalledWith('a1', 'u1', {
      name: 'Power Ltd', currencyCode: 'PLN', service: 'gas', categoryId: 'bills',
      payments: [{ dueDate: '2020-01-01', amount: 474, paid: true }, { dueDate: '2999-01-01', amount: 691 }],
    });
    await expect(svc.createPlan(offerId, 'u1')).resolves.toEqual({ status: 'expired' });
    expect(installments.create).toHaveBeenCalledTimes(1);
  });

  it('creates one plan for two taps at once', async () => {
    const { svc, installments } = setup();
    const { offerId } = (await svc.createPlanOffer(OWNER, PLAN, FALLBACK))!;
    await Promise.all([svc.createPlan(offerId, 'u1'), svc.createPlan(offerId, 'u1')]);
    expect(installments.create).toHaveBeenCalledTimes(1);
  });

  it("refuses someone else's button, a viewer and a former member", async () => {
    for (const [role, user, status] of [['editor', 'u2', 'not_owner'], ['viewer', 'u1', 'viewer'], [null, 'u1', 'viewer']] as const) {
      const { svc, installments } = setup({ role });
      const { offerId } = (await svc.createPlanOffer(OWNER, PLAN, FALLBACK))!;
      await expect(svc.createPlan(offerId, user)).resolves.toEqual({ status });
      expect(installments.create).not.toHaveBeenCalled();
    }
  });

  it('keeps the offer for another try after a failure', async () => {
    const { svc, installments } = setup({ createFails: true });
    const { offerId } = (await svc.createPlanOffer(OWNER, PLAN, FALLBACK))!;
    await expect(svc.createPlan(offerId, 'u1')).resolves.toEqual({ status: 'failed' });
    installments.create.mockResolvedValue({});
    await expect(svc.createPlan(offerId, 'u1')).resolves.toMatchObject({ status: 'created' });
  });

  it('offers nothing for a bill or an empty table', async () => {
    const { svc } = setup();
    await expect(svc.createPlanOffer(OWNER, BILL, FALLBACK)).resolves.toBeNull();
    await expect(svc.createPlanOffer(OWNER, { ...PLAN, payments: [] }, FALLBACK)).resolves.toBeNull();
  });
});
