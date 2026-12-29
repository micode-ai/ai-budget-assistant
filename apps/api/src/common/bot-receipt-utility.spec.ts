import type { UtilityDocumentReading } from '@budget/shared-types';
import { BotReceiptUtilityService, pickBillTwin, utilityReadingInput, type TwinRow } from './bot-receipt-utility';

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
  const installments = { create: over.createFails ? jest.fn().mockRejectedValue(new Error('x')) : jest.fn().mockResolvedValue({ payments: [{ id: 'p1' }] }) };
  const bills = { keep: jest.fn().mockResolvedValue(undefined) };
  const usage = { trackAiUsage: jest.fn().mockResolvedValue(undefined), refundAiUsage: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Europe/Warsaw' }) },
    accountMember: { findFirst: jest.fn().mockResolvedValue(over.role === null ? null : { role: over.role ?? 'editor' }) },
    installmentPayment: { findFirst: jest.fn().mockResolvedValue(null) },
    category: { findFirst: jest.fn().mockResolvedValue({ id: 'bills' }) },
    expense: { findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(over.repeat ? { id: 'e1' } : null) },
  };
  const docs = { add: jest.fn().mockResolvedValue({}) };
  const svc = new BotReceiptUtilityService(
    documents as never, utilities as never, installments as never, usage as never, prisma as never, cache as never, docs as never, bills as never,
  );
  return { svc, documents, utilities, installments, usage, prisma, docs, bills };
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

describe('pickBillTwin', () => {
  const bill = { merchant: 'Power Ltd', provider: 'Power Trade', amount: 133.1, currencyCode: 'PLN', date: '2026-12-12', dueDate: '2026-12-29', periodEnd: '2026-12-12' };
  const row = (over: Partial<TwinRow> & { day?: string } = {}): TwinRow => ({
    id: 'e', merchant: 'Power', description: null, amount: 133.1, currencyCode: 'PLN', date: new Date(over.day ?? '2026-12-28'), ...over,
  });

  it('takes the supplier match nearest to the due date', () => {
    expect(pickBillTwin(bill, [row({ id: 'far', day: '2027-01-29' }), row({ id: 'near' })])?.id).toBe('near');
  });

  it('skips the same amount already read for another month', () => {
    expect(pickBillTwin(bill, [row({ utilityReading: { periodEnd: new Date('2026-11-12') } })])).toBeNull();
    expect(pickBillTwin(bill, [row({ utilityReading: { periodEnd: new Date('2026-12-12') } })])?.id).toBe('e');
  });

  it('without a name takes a single row only, by cents or by the bills category', () => {
    const other = row({ merchant: 'Electricity' });
    expect(pickBillTwin(bill, [other])?.id).toBe('e');
    expect(pickBillTwin(bill, [other, row({ merchant: 'Shoes' })])).toBeNull();
    expect(pickBillTwin({ ...bill, amount: 100 }, [other])).toBeNull();
    expect(pickBillTwin({ ...bill, amount: 100 }, [{ ...other, category: { systemKey: 'billsAndUtilities' } }])?.id).toBe('e');
  });
});

describe('BotReceiptUtilityService', () => {
  it('looks for the twin from the issue date past the due date, never at planned or others\' private rows', async () => {
    const { svc, prisma } = setup();
    prisma.expense.findMany.mockResolvedValue([{ id: 'e9', merchant: 'Power', description: null, amount: 133.1, currencyCode: 'PLN', date: new Date('2026-12-29') }]);
    const bill = { merchant: 'Power Ltd', amount: 133.1, currencyCode: 'PLN', date: '2026-12-12', dueDate: '2026-12-29' };
    await expect(svc.findTwin(OWNER, bill)).resolves.toEqual({ id: 'e9', what: 'Power, 133.10 PLN, 2026-12-29' });
    const { where } = prisma.expense.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ accountId: 'a1', isDeleted: false, isPlanned: false, OR: [{ isPrivate: false }, { userId: 'u1' }] });
    expect(where.date.gte.toISOString().slice(0, 10)).toBe('2026-12-09');
    expect(where.date.lte.toISOString().slice(0, 10)).toBe('2027-02-12');
    prisma.expense.findMany.mockRejectedValue(new Error('x'));
    await expect(svc.findTwin(OWNER, bill)).resolves.toBeNull();
  });

  it('schedules an unpaid bill as one pending payment and keeps the bill with it', async () => {
    const { svc, installments, bills, prisma } = setup();
    const reading = utilityReadingInput(BILL, { amount: 133.1, currencyCode: 'PLN' });
    const bill = { name: 'Power Ltd', amount: 133.1, currencyCode: 'PLN', dueDate: '2027-01-04', reading, file: { imageBase64: 'eA==', mimeType: 'application/pdf' } };
    await expect(svc.scheduleBill(OWNER, bill)).resolves.toBe('created');
    expect(installments.create).toHaveBeenCalledWith('a1', 'u1', {
      name: 'Power Ltd', currencyCode: 'PLN', service: 'electricity', categoryId: 'bills', payments: [{ dueDate: '2027-01-04', amount: 133.1 }],
    });
    expect(bills.keep).toHaveBeenCalledWith('a1', 'p1', reading, bill.file);

    // Sent again, or already a row of a plan: no second plan.
    prisma.installmentPayment.findFirst.mockResolvedValue({ id: 'p7' });
    await expect(svc.scheduleBill(OWNER, bill)).resolves.toBe('planned');
    expect(installments.create).toHaveBeenCalledTimes(1);
    expect(bills.keep).toHaveBeenLastCalledWith('a1', 'p7', reading, bill.file);
  });

  it('knows whether a bill is still to be paid', async () => {
    const { svc } = setup();
    await expect(svc.isUpcoming('u1', '2999-01-01')).resolves.toBe(true);
    await expect(svc.isUpcoming('u1', '2020-01-01')).resolves.toBe(false);
    await expect(svc.isUpcoming('u1', null)).resolves.toBe(false);
  });

  it('attaches the reading and the file; a full attachment list does not undo the reading; a viewer cannot', async () => {
    const input = utilityReadingInput(BILL, { amount: 133.1, currencyCode: 'PLN' })!;
    const file = { imageBase64: 'eA==', mimeType: 'application/pdf' };
    const { svc, utilities, docs } = setup();
    docs.add.mockRejectedValue(new Error('documents_limit'));
    await expect(svc.attachToExpense(OWNER, 'e9', input, file)).resolves.toBe('saved');
    expect(utilities.upsert).toHaveBeenCalledWith('a1', 'e9', input);
    const viewer = setup({ role: 'viewer' });
    await expect(viewer.svc.attachToExpense(OWNER, 'e9', input, file)).resolves.toBe('viewer');
    expect(viewer.utilities.upsert).not.toHaveBeenCalled();
  });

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
