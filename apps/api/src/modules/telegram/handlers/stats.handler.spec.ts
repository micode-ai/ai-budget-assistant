import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { StatsHandler } from './stats.handler';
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
  return { handler: new StatsHandler(new ChartDeliveryService(charts as never, new ChartSenderRegistry(), subs as never)), charts, subs };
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
    expect(extra.reply_markup.inline_keyboard).toHaveLength(2);
    expect(extra.reply_markup.inline_keyboard[0][0].callback_data).toBe('st:0:1');
    expect(extra.reply_markup.inline_keyboard[0][1].text).toContain('🔒');
  });

  it('a failed tier lookup still sends the chart, drawing locks as free', async () => {
    const { handler, subs } = make();
    subs.getOrCreateSubscription.mockRejectedValue(new Error('db down'));
    const ctx = makeCtx();
    await handler.handle(ctx as never);
    expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
    expect(ctx.reply).not.toHaveBeenCalled();
    expect(ctx.replyWithPhoto.mock.calls[0][1].reply_markup.inline_keyboard[0][1].text).toContain('🔒');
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
    expect(extra.reply_markup.inline_keyboard).toHaveLength(2);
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
});
