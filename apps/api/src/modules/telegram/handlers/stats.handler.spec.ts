import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { StatsHandler } from './stats.handler';
import { AdhocAlternativesService } from '../../charts/adhoc/adhoc-alternatives.service';
import { toTelegramKeyboard } from '../charts/telegram-keyboard';
import { t } from '../helpers/i18n';
import { refusalMessage } from '../../../common/bot-i18n/shared-messages';

const png = Buffer.from('png');

function makeCtx(over: { userState?: any; data?: string } = {}) {
  const userState = Object.prototype.hasOwnProperty.call(over, 'userState')
    ? over.userState
    : { userId: 'u1', accountId: 'a1', accountRole: 'viewer', language: 'en', telegramUserId: 'tg1' };
  return {
    userState,
    from: { language_code: 'en' },
    callbackQuery: over.data ? { data: over.data } : undefined,
    reply: jest.fn().mockResolvedValue(undefined),
    replyWithPhoto: jest.fn().mockResolvedValue(undefined),
    editMessageMedia: jest.fn().mockResolvedValue(undefined),
    answerCbQuery: jest.fn().mockResolvedValue(undefined),
  };
}

function make(outcome: any = { ok: true, png, caption: 'cap' }, tier = 'free') {
  const charts = { getChart: jest.fn().mockResolvedValue(outcome) };
  const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier }) };
  return { handler: new StatsHandler(new ChartDeliveryService(charts as never, new ChartSenderRegistry(), subs as never, {} as never, {} as never)), charts, subs };
}

describe('StatsHandler', () => {
  it('/stats sends spending_period/this_month with the picker', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'this_month' });
    const [media, extra] = ctx.replyWithPhoto.mock.calls[0];
    expect(media).toEqual({ source: png });
    expect(extra.caption).toBe('cap');
    expect(extra.parse_mode).toBe('HTML');
    expect(extra.reply_markup.inline_keyboard).toHaveLength(3);
    expect(extra.reply_markup.inline_keyboard[0][0].callback_data).toBe('st:0:1');
    expect(extra.reply_markup.inline_keyboard[1].map((b: any) => b.callback_data)).toEqual(['sg:0:0:1', 'sg:1:0:1', 'sg:2:0:1']);
    for (const b of extra.reply_markup.inline_keyboard.flat()) expect(Buffer.byteLength(b.callback_data)).toBeLessThanOrEqual(64);
    expect(extra.reply_markup.inline_keyboard[0][2].text).toContain('🔒');
  });

  it('a failed tier lookup still sends the chart, drawing locks as free', async () => {
    const { handler, subs } = make();
    subs.getOrCreateSubscription.mockRejectedValue(new Error('db down'));
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
    expect(ctx.reply).not.toHaveBeenCalled();
    expect(ctx.replyWithPhoto.mock.calls[0][1].reply_markup.inline_keyboard[0][2].text).toContain('🔒');
  });

  it('sends the caption HTML-escaped (photo and edit)', async () => {
    const { handler } = make({ ok: true, png, caption: 'A <b> & C > D' });
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(ctx.replyWithPhoto.mock.calls[0][1].caption).toBe('A &lt;b&gt; &amp; C &gt; D');
    const ctx2 = makeCtx({ data: 'st:0:0' });
    await handler.handleCallback(ctx2 as never, '0:0');
    expect(ctx2.editMessageMedia.mock.calls[0][0].caption).toBe('A &lt;b&gt; &amp; C &gt; D');
  });

  it('viewer can use /stats', async () => {
    const { handler } = make();
    const ctx = makeCtx();
    expect(ctx.userState.accountRole).toBe('viewer');
    await handler.handle(ctx as never);
    expect(ctx.replyWithPhoto).toHaveBeenCalled();
  });

  it('unlinked user gets the link prompt', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ userState: undefined });
    await handler.handle(ctx as never);
    expect(ctx.reply).toHaveBeenCalledWith(t('linkFirst', 'en'), { parse_mode: 'HTML' });
    expect(charts.getChart).not.toHaveBeenCalled();
  });

  it('a refusal is a text reply from refusalMessage, no photo', async () => {
    const { handler } = make({ ok: false, refusal: 'no_data' });
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(ctx.reply).toHaveBeenCalledWith(refusalMessage('no_data', 'en'), { parse_mode: 'HTML' });
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
  });

  it('a thrown render error gives the generic localised reply', async () => {
    const { handler, charts } = make();
    charts.getChart.mockRejectedValue(new Error('boom'));
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(ctx.reply).toHaveBeenCalledWith(t('chartRenderFailed', 'en'), { parse_mode: 'HTML' });
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
  });

  it('a type button re-renders via editMessageMedia on the same message', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'st:2:3' });
    await handler.handleCallback(ctx as never, '2:3');
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'by_category', period: 'last_3_months' });
    const [media, extra] = ctx.editMessageMedia.mock.calls[0];
    expect(media).toEqual({ type: 'photo', media: { source: png }, caption: 'cap', parse_mode: 'HTML' });
    expect(extra.reply_markup.inline_keyboard).toHaveLength(3);
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
    expect(ctx.answerCbQuery).toHaveBeenCalled();
  });

  it('editMessageMedia throwing falls back to a new photo', async () => {
    const { handler } = make();
    const ctx = makeCtx({ data: 'st:0:0' });
    ctx.editMessageMedia.mockRejectedValue(new Error('message to edit not found'));
    await handler.handleCallback(ctx as never, '0:0');
    expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
    expect(ctx.replyWithPhoto.mock.calls[0][0]).toEqual({ source: png });
  });

  it('a tapped locked type for a free user gets the tier refusal text', async () => {
    const { handler } = make({ ok: false, refusal: 'tier_required' });
    const ctx = makeCtx({ data: 'st:1:1' });
    await handler.handleCallback(ctx as never, '1:1');
    expect(ctx.reply).toHaveBeenCalledWith(refusalMessage('tier_required', 'en'), { parse_mode: 'HTML' });
    expect(ctx.editMessageMedia).not.toHaveBeenCalled();
  });

  it('ignores malformed callback payloads', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'st:9:9' });
    await handler.handleCallback(ctx as never, '9:9');
    expect(charts.getChart).not.toHaveBeenCalled();
    expect(ctx.answerCbQuery).toHaveBeenCalled();
  });

  it('an old st: callback maps to the same chart as before the grouping', async () => {
    const { handler, charts } = make();
    for (const [ti, type] of [[3, 'budgets'], [4, 'safe_to_spend'], [5, 'income_vs_expense'], [6, 'top_merchants'], [7, 'spending_calendar']] as const) {
      const ctx = makeCtx({ data: `st:${ti}:1` });
      await handler.handleCallback(ctx as never, `${ti}:1`);
      expect(charts.getChart).toHaveBeenLastCalledWith('u1', 'a1', { type, period: 'this_month' });
    }
  });

  it('a group tap re-renders only the keyboard for that group, keeping chart and period', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'sg:2:2:3' }) as any;
    ctx.editMessageReplyMarkup = jest.fn().mockResolvedValue(undefined);
    await handler.handleGroupCallback(ctx, '2:2:3');
    expect(charts.getChart).not.toHaveBeenCalled();
    const markup = ctx.editMessageReplyMarkup.mock.calls[0][0];
    expect(markup.inline_keyboard[0].map((b: any) => b.callback_data)).toEqual(['st:10:3', 'st:11:3']);
    expect(markup.inline_keyboard[1][2].text.startsWith('✓')).toBe(true);
    expect(markup.inline_keyboard[2][3].text.startsWith('✓')).toBe(true);
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
    expect(ctx.answerCbQuery).toHaveBeenCalled();
  });

  it('a group tap whose edit fails sends a fresh picker message, not an error', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'sg:1:2:1' }) as any;
    ctx.editMessageReplyMarkup = jest.fn().mockRejectedValue(new Error('message to edit not found'));
    await handler.handleGroupCallback(ctx, '1:2:1');
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'by_category', period: 'this_month' });
    expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
    const markup = ctx.replyWithPhoto.mock.calls[0][1].reply_markup;
    expect(markup.inline_keyboard[0].map((b: any) => b.callback_data)).toEqual(['st:1:1', 'st:5:1', 'st:3:1', 'st:4:1', 'st:9:1']);
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it('tapping the already-shown group (message is not modified) is a no-op, no new photo, no render', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'sg:0:0:1' }) as any;
    ctx.editMessageReplyMarkup = jest
      .fn()
      .mockRejectedValue(new Error('400: Bad Request: message is not modified: specified new message content and reply markup are exactly the same'));
    await handler.handleGroupCallback(ctx, '0:0:1');
    expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
    expect(charts.getChart).not.toHaveBeenCalled();
    expect(ctx.reply).not.toHaveBeenCalled();
  });

  it('ignores a malformed group payload', async () => {
    const { handler, charts } = make();
    const ctx = makeCtx({ data: 'sg:9:0:0' }) as any;
    ctx.editMessageReplyMarkup = jest.fn();
    await handler.handleGroupCallback(ctx, '9:0:0');
    expect(ctx.editMessageReplyMarkup).not.toHaveBeenCalled();
    expect(charts.getChart).not.toHaveBeenCalled();
  });
});

describe('StatsHandler ad-hoc alternative buttons (cha:)', () => {
  const spec: any = { measure: 'expense', subject: 'ремонт', subjectKind: 'auto', groupBy: 'category', form: 'pie', period: 'this_month' };

  function makeAlt(member = true) {
    const store = new Map<string, unknown>();
    const cache = {
      setIfAbsent: jest.fn(async (k: string) => (store.has(k) ? false : (store.set(k, 1), true))),
      set: jest.fn(async (k: string, v: unknown) => void store.set(k, JSON.parse(JSON.stringify(v)))),
      get: jest.fn(async (k: string) => store.get(k) ?? null),
    };
    const prisma = { accountMember: { findUnique: jest.fn().mockResolvedValue(member ? { id: 'm' } : null) } };
    const alternatives = new AdhocAlternativesService(cache as never, prisma as never);
    const adhoc = {
      getPng: jest.fn().mockResolvedValue({
        ok: true,
        png,
        caption: 'cap',
        alternatives: [{ kind: 'category', name: 'Ремонт' }],
      }),
    };
    // Mirrors TelegramChartSender: the keyboard the photo would carry.
    const sent: { target: string; keyboard?: ReturnType<typeof toTelegramKeyboard>; text?: string }[] = [];
    const registry = new ChartSenderRegistry();
    registry.register({
      channel: 'telegram',
      sendChart: async (target: string, _png: Buffer, _c: string, buttons: any) =>
        void sent.push({ target, keyboard: toTelegramKeyboard(buttons) }),
      sendText: async (target: string, text: string) => void sent.push({ target, text }),
    });
    const delivery = new ChartDeliveryService({} as never, registry, {} as never, adhoc as never, alternatives);
    return { handler: new StatsHandler(delivery), delivery, adhoc, sent };
  }

  it('a chart with alternatives carries a cha:<id> button within 64 bytes', async () => {
    const { delivery, sent } = makeAlt();
    await delivery.deliverAdhoc('telegram', '777', 'u1', 'a1', spec, 'en');
    const [button] = sent[0].keyboard!.inline_keyboard.flat();
    expect(button.text).toBe('Show as category «Ремонт»');
    expect(button.callback_data).toMatch(/^cha:[0-9a-f]{16}$/);
    expect(Buffer.byteLength(button.callback_data)).toBeLessThanOrEqual(64);
  });

  it('no alternatives -> no buttons', async () => {
    const { delivery, adhoc, sent } = makeAlt();
    adhoc.getPng.mockResolvedValueOnce({ ok: true, png, caption: 'cap', alternatives: [] });
    await delivery.deliverAdhoc('telegram', '777', 'u1', 'a1', spec, 'en');
    expect(sent[0].keyboard!.inline_keyboard).toEqual([]);
  });

  it("a tap redraws the user's own word with subjectKind forced to the alternative, on the stored account", async () => {
    const { handler, delivery, adhoc, sent } = makeAlt();
    await delivery.deliverAdhoc('telegram', '777', 'u1', 'a1', spec, 'en');
    const data = sent[0].keyboard!.inline_keyboard[0][0].callback_data;
    const ctx: any = { ...makeCtx(), chat: { id: 777 } };
    await handler.handleAltCallback(ctx, data.slice('cha:'.length));
    expect(ctx.answerCbQuery).toHaveBeenCalled();
    expect(adhoc.getPng).toHaveBeenLastCalledWith('u1', 'a1', {
      ...spec,
      subjectKind: 'category',
    });
    expect(sent).toHaveLength(2);
    expect(sent[1].target).toBe('777');
  });

  it("another user's tap answers with the expired text and never calls getPng", async () => {
    const { handler, delivery, adhoc, sent } = makeAlt();
    await delivery.deliverAdhoc('telegram', '777', 'u1', 'a1', spec, 'en');
    const data = sent[0].keyboard!.inline_keyboard[0][0].callback_data;
    adhoc.getPng.mockClear();
    const ctx: any = {
      ...makeCtx({ userState: { userId: 'u2', accountId: 'a1', language: 'en', telegramUserId: 'tg2' } }),
      chat: { id: 777 },
    };
    await handler.handleAltCallback(ctx, data.slice('cha:'.length));
    expect(adhoc.getPng).not.toHaveBeenCalled();
    expect(sent[1]).toEqual({ target: '777', text: expect.stringContaining('expired') });
  });

  it('an expired id answers with the expired text', async () => {
    const { handler, adhoc, sent } = makeAlt();
    const ctx: any = { ...makeCtx(), chat: { id: 777 } };
    await handler.handleAltCallback(ctx, 'abcd1234abcd1234');
    expect(adhoc.getPng).not.toHaveBeenCalled();
    expect(sent).toEqual([{ target: '777', text: expect.stringContaining('expired') }]);
  });

  it('an unlinked tap asks to link first', async () => {
    const { handler, adhoc } = makeAlt();
    const ctx: any = makeCtx({ userState: undefined });
    await handler.handleAltCallback(ctx, 'abcd1234abcd1234');
    expect(ctx.reply).toHaveBeenCalledWith(t('linkFirst', 'en'), expect.anything());
    expect(adhoc.getPng).not.toHaveBeenCalled();
  });

  it('the keyboard shortens a long alternative label', () => {
    const kb = toTelegramKeyboard([[{ id: 'abcd1234', label: 'x'.repeat(100), kind: 'alt' }]]);
    expect(Array.from(kb.inline_keyboard[0][0].text)).toHaveLength(64);
    expect(kb.inline_keyboard[0][0].text.endsWith('…')).toBe(true);
  });
});
