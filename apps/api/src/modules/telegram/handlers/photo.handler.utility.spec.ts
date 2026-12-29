import { PhotoHandler } from './photo.handler';
import { t } from '../helpers/i18n';

// A utility bill or a payment schedule sent to the bot (common/bot-receipt-utility.ts stubbed here).

jest.mock('../helpers/download-file', () => ({ downloadFile: jest.fn().mockResolvedValue(Buffer.from('pdf')) }));

const BILL = {
  type: 'bill', kind: 'electricity', consumption: 85, unit: 'kwh', periodStart: '2026-11-12', periodEnd: '2026-12-12',
  meterFrom: null, meterTo: null, fixedCost: null, bill: { currencyCode: 'PLN' }, payments: [],
};

function setup(documentKind: string | null, over: { doc?: unknown; offer?: unknown; twin?: unknown; upcoming?: boolean; saved?: boolean } = {}) {
  const store = new Map<string, unknown>();
  const cache = {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
    del: jest.fn(async (...keys: string[]) => keys.forEach((k) => store.delete(k))),
    setIfAbsent: jest.fn(async () => true),
  };
  const receipt = {
    amount: 133.1, discountAmount: null, currencyCode: 'PLN', description: 'Power', categoryId: null, merchant: 'Power Ltd',
    date: '2026-12-15', confidence: 0.9, receiptItems: [], location: null, documentKind,
  };
  const utility = {
    read: jest.fn().mockResolvedValue(over.doc === undefined ? BILL : over.doc),
    createPlanOffer: jest.fn().mockResolvedValue(over.offer ?? null),
    saveReading: jest.fn().mockResolvedValue(over.saved ?? true),
    findTwin: jest.fn().mockResolvedValue(over.twin ?? null),
    isUpcoming: jest.fn().mockResolvedValue(over.upcoming ?? false),
    scheduleBill: jest.fn().mockResolvedValue('created'),
    attachToExpense: jest.fn().mockResolvedValue('saved'),
    createPlan: jest.fn(),
    dropPlanOffer: jest.fn().mockResolvedValue(true),
  };
  const expenses = { create: jest.fn().mockResolvedValue({ expense: { id: 'exp-1', amount: 133.1, currencyCode: 'PLN', description: 'Power' } }) };
  const handler = new PhotoHandler(
    { parseReceiptPdf: jest.fn().mockResolvedValue(receipt) } as never,
    expenses as never,
    { trackAiUsage: jest.fn().mockResolvedValue(undefined) } as never,
    { create: jest.fn() } as never,
    { reconcileWithReceipt: jest.fn().mockResolvedValue({ checkedLabels: [] }) } as never,
    cache as never,
    { recordExternalWrite: jest.fn().mockResolvedValue(null) } as never,
    { updateConversationId: jest.fn() } as never,
    undefined, undefined, undefined,
    utility as never,
  );
  const ctx = {
    userState: { userId: 'u1', accountId: 'a1', accountRole: 'editor', language: 'en' },
    from: { id: 1, language_code: 'en' },
    chat: { id: 1 },
    message: { document: { mime_type: 'application/pdf', file_id: 'F' } },
    sendChatAction: jest.fn().mockResolvedValue(undefined),
    telegram: { getFileLink: jest.fn().mockResolvedValue({ href: 'https://t.example/f' }), deleteMessage: jest.fn() },
    reply: jest.fn().mockResolvedValue({ message_id: 1 }),
    editMessageText: jest.fn().mockResolvedValue(undefined),
    answerCbQuery: jest.fn().mockResolvedValue(undefined),
  };
  return { handler, utility, expenses, ctx };
}
const button = (call: unknown[]) =>
  (call[1] as { reply_markup: { inline_keyboard: { callback_data: string }[][] } }).reply_markup.inline_keyboard[0][0].callback_data;

describe('Telegram PhotoHandler — utility documents', () => {
  it('does not read a shop receipt a second time', async () => {
    const { handler, utility, ctx } = setup(null);
    await handler.handleDocument(ctx as never);
    expect(utility.read).not.toHaveBeenCalled();
    expect(button(ctx.reply.mock.calls[0])).toMatch(/^receipt_add:/);
  });

  it('shows the consumption on the card and saves it with the confirmed expense only', async () => {
    const { handler, utility, ctx } = setup('utility_bill');
    await handler.handleDocument(ctx as never);
    expect(ctx.reply.mock.calls[0][0]).toContain('Electricity: 85 kWh (2026-11-12 – 2026-12-12)');
    expect(utility.saveReading).not.toHaveBeenCalled();

    await handler.handleReceiptAddCallback(ctx as never, button(ctx.reply.mock.calls[0]).split(':')[1]);
    expect(utility.saveReading).toHaveBeenCalledWith('a1', 'exp-1', expect.objectContaining({ kind: 'electricity', consumption: 85, unit: 'kwh' }));
    expect(ctx.editMessageText.mock.calls[0][0]).toContain('Electricity: 85 kWh');
  });

  const DUE = { ...BILL, bill: { currencyCode: 'PLN', dueDate: '2027-01-04' } };

  it('offers to schedule an unpaid bill first and creates no expense', async () => {
    const { handler, utility, expenses, ctx } = setup('utility_bill', { doc: DUE, upcoming: true });
    await handler.handleDocument(ctx as never);
    const id = button(ctx.reply.mock.calls[0]).split(':')[1];
    expect(button(ctx.reply.mock.calls[0])).toBe(`bill_plan:${id}`);
    await handler.handleBillPlanCallback(ctx as never, id);
    expect(utility.scheduleBill.mock.calls[0][1]).toMatchObject({ name: 'Power Ltd', amount: 133.1, dueDate: '2027-01-04', reading: { consumption: 85 } });
    expect(expenses.create).not.toHaveBeenCalled();
    await handler.handleBillPlanCallback(ctx as never, id);
    expect(utility.scheduleBill).toHaveBeenCalledTimes(1);
  });

  it('asks about an existing expense before scheduling', async () => {
    const { handler, utility, ctx } = setup('utility_bill', { doc: DUE, upcoming: true, twin: { id: 'old', what: 'Power' } });
    await handler.handleDocument(ctx as never);
    const id = button(ctx.reply.mock.calls[0]).split(':')[1];
    await handler.handleBillPlanCallback(ctx as never, id);
    expect(utility.scheduleBill).not.toHaveBeenCalled();
    expect(button(ctx.reply.mock.calls[1])).toBe(`receipt_bill:${id}`);
    await handler.handleBillPlanCallback(ctx as never, id, true);
    expect(utility.scheduleBill).toHaveBeenCalledTimes(1);
  });

  it('asks before recording a bill twice and puts the consumption on the existing expense', async () => {
    const { handler, utility, expenses, ctx } = setup('utility_bill', { twin: { id: 'old', what: 'Power, 133.10 PLN, 2026-12-28' } });
    await handler.handleDocument(ctx as never);
    const id = button(ctx.reply.mock.calls[0]).split(':')[1];
    await handler.handleReceiptAddCallback(ctx as never, id);
    expect(expenses.create).not.toHaveBeenCalled();
    expect(button(ctx.reply.mock.calls[1])).toBe(`receipt_bill:${id}`);
    await handler.handleBillAttachCallback(ctx as never, id);
    expect(utility.attachToExpense.mock.calls[0].slice(1, 3)).toEqual(['old', expect.objectContaining({ consumption: 85 })]);
    expect(expenses.create).not.toHaveBeenCalled();
    expect(ctx.editMessageText.mock.calls[0][0]).toContain('2026-12-28');
  });

  it('"Keep both" still creates the expense; an unread bill is warned about without the attach button', async () => {
    const { handler, expenses, ctx } = setup('utility_bill', { doc: null, twin: { id: 'old', what: 'Power' } });
    await handler.handleDocument(ctx as never);
    const id = button(ctx.reply.mock.calls[0]).split(':')[1];
    await handler.handleReceiptAddCallback(ctx as never, id);
    expect(button(ctx.reply.mock.calls[1])).toBe(`receipt_keep:${id}`);
    await handler.handleReceiptAddCallback(ctx as never, id, 'keep');
    expect(expenses.create).toHaveBeenCalledTimes(1);
  });

  it('says so when the consumption was not read or not saved', async () => {
    const unread = setup('utility_bill', { doc: null });
    await unread.handler.handleDocument(unread.ctx as never);
    expect(unread.ctx.reply.mock.calls[0][0]).toContain(t('utilityNotRead', 'en'));

    const unsaved = setup('utility_bill', { saved: false });
    await unsaved.handler.handleDocument(unsaved.ctx as never);
    await unsaved.handler.handleReceiptAddCallback(unsaved.ctx as never, button(unsaved.ctx.reply.mock.calls[0]).split(':')[1]);
    expect(unsaved.ctx.editMessageText.mock.calls[0][0]).toContain(t('utilityNotSaved', 'en'));
  });

  it('offers a plan for a schedule instead of the receipt card, with user text escaped', async () => {
    const offer = {
      userId: 'u1', accountId: 'a1', name: 'Gas <b>', service: 'gas', currencyCode: 'PLN',
      payments: [{ dueDate: '2026-12-01', amount: 474, paid: true }, { dueDate: '2027-01-01', amount: 691 }],
    };
    const { handler, utility, expenses, ctx } = setup('payment_plan', { offer: { offerId: 'o1', offer } });
    await handler.handleDocument(ctx as never);
    expect(ctx.reply).toHaveBeenCalledTimes(1);
    const [text] = ctx.reply.mock.calls[0];
    expect(text).toContain('Gas &lt;b&gt;');
    expect(text).toContain('✅ 2026-12-01');
    expect(text).toContain(t('planPastPaid', 'en'));
    expect(button(ctx.reply.mock.calls[0])).toBe('plan_add:o1');

    utility.createPlan.mockResolvedValue({ status: 'created', offer, repeats: true });
    await handler.handlePlanAddCallback(ctx as never, 'o1');
    expect(ctx.editMessageText.mock.calls[0][0]).toContain(t('planRepeats', 'en'));
    expect(expenses.create).not.toHaveBeenCalled();
  });
});
