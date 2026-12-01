"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const stats_handler_1 = require("./stats.handler");
const i18n_1 = require("../helpers/i18n");
const shared_messages_1 = require("../../../common/bot-i18n/shared-messages");
const png = Buffer.from('png');
function makeCtx(over = {}) {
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
function make(outcome = { ok: true, png, caption: 'cap' }, tier = 'free') {
    const charts = { getChart: jest.fn().mockResolvedValue(outcome) };
    const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier }) };
    return { handler: new stats_handler_1.StatsHandler(new chart_delivery_service_1.ChartDeliveryService(charts, new chart_sender_registry_1.ChartSenderRegistry(), subs)), charts, subs };
}
describe('StatsHandler', () => {
    it('/stats sends spending_period/this_month with the picker', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx();
        await handler.handle(ctx);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'this_month' });
        const [media, extra] = ctx.replyWithPhoto.mock.calls[0];
        expect(media).toEqual({ source: png });
        expect(extra.caption).toBe('cap');
        expect(extra.parse_mode).toBe('HTML');
        expect(extra.reply_markup.inline_keyboard).toHaveLength(3);
        expect(extra.reply_markup.inline_keyboard[0][0].callback_data).toBe('st:0:1');
        expect(extra.reply_markup.inline_keyboard[1].map((b) => b.callback_data)).toEqual(['sg:0:0:1', 'sg:1:0:1', 'sg:2:0:1']);
        for (const b of extra.reply_markup.inline_keyboard.flat())
            expect(Buffer.byteLength(b.callback_data)).toBeLessThanOrEqual(64);
        expect(extra.reply_markup.inline_keyboard[0][2].text).toContain('🔒');
    });
    it('a failed tier lookup still sends the chart, drawing locks as free', async () => {
        const { handler, subs } = make();
        subs.getOrCreateSubscription.mockRejectedValue(new Error('db down'));
        const ctx = makeCtx();
        await handler.handle(ctx);
        expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
        expect(ctx.reply).not.toHaveBeenCalled();
        expect(ctx.replyWithPhoto.mock.calls[0][1].reply_markup.inline_keyboard[0][2].text).toContain('🔒');
    });
    it('sends the caption HTML-escaped (photo and edit)', async () => {
        const { handler } = make({ ok: true, png, caption: 'A <b> & C > D' });
        const ctx = makeCtx();
        await handler.handle(ctx);
        expect(ctx.replyWithPhoto.mock.calls[0][1].caption).toBe('A &lt;b&gt; &amp; C &gt; D');
        const ctx2 = makeCtx({ data: 'st:0:0' });
        await handler.handleCallback(ctx2, '0:0');
        expect(ctx2.editMessageMedia.mock.calls[0][0].caption).toBe('A &lt;b&gt; &amp; C &gt; D');
    });
    it('viewer can use /stats', async () => {
        const { handler } = make();
        const ctx = makeCtx();
        expect(ctx.userState.accountRole).toBe('viewer');
        await handler.handle(ctx);
        expect(ctx.replyWithPhoto).toHaveBeenCalled();
    });
    it('unlinked user gets the link prompt', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ userState: undefined });
        await handler.handle(ctx);
        expect(ctx.reply).toHaveBeenCalledWith((0, i18n_1.t)('linkFirst', 'en'), { parse_mode: 'HTML' });
        expect(charts.getChart).not.toHaveBeenCalled();
    });
    it('a refusal is a text reply from refusalMessage, no photo', async () => {
        const { handler } = make({ ok: false, refusal: 'no_data' });
        const ctx = makeCtx();
        await handler.handle(ctx);
        expect(ctx.reply).toHaveBeenCalledWith((0, shared_messages_1.refusalMessage)('no_data', 'en'), { parse_mode: 'HTML' });
        expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
    });
    it('a thrown render error gives the generic localised reply', async () => {
        const { handler, charts } = make();
        charts.getChart.mockRejectedValue(new Error('boom'));
        const ctx = makeCtx();
        await handler.handle(ctx);
        expect(ctx.reply).toHaveBeenCalledWith((0, i18n_1.t)('chartRenderFailed', 'en'), { parse_mode: 'HTML' });
        expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
    });
    it('a type button re-renders via editMessageMedia on the same message', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ data: 'st:2:3' });
        await handler.handleCallback(ctx, '2:3');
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
        await handler.handleCallback(ctx, '0:0');
        expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
        expect(ctx.replyWithPhoto.mock.calls[0][0]).toEqual({ source: png });
    });
    it('a tapped locked type for a free user gets the tier refusal text', async () => {
        const { handler } = make({ ok: false, refusal: 'tier_required' });
        const ctx = makeCtx({ data: 'st:1:1' });
        await handler.handleCallback(ctx, '1:1');
        expect(ctx.reply).toHaveBeenCalledWith((0, shared_messages_1.refusalMessage)('tier_required', 'en'), { parse_mode: 'HTML' });
        expect(ctx.editMessageMedia).not.toHaveBeenCalled();
    });
    it('ignores malformed callback payloads', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ data: 'st:9:9' });
        await handler.handleCallback(ctx, '9:9');
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(ctx.answerCbQuery).toHaveBeenCalled();
    });
    it('an old st: callback maps to the same chart as before the grouping', async () => {
        const { handler, charts } = make();
        for (const [ti, type] of [[3, 'budgets'], [4, 'safe_to_spend'], [5, 'income_vs_expense'], [6, 'top_merchants'], [7, 'spending_calendar']]) {
            const ctx = makeCtx({ data: `st:${ti}:1` });
            await handler.handleCallback(ctx, `${ti}:1`);
            expect(charts.getChart).toHaveBeenLastCalledWith('u1', 'a1', { type, period: 'this_month' });
        }
    });
    it('a group tap re-renders only the keyboard for that group, keeping chart and period', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ data: 'sg:2:2:3' });
        ctx.editMessageReplyMarkup = jest.fn().mockResolvedValue(undefined);
        await handler.handleGroupCallback(ctx, '2:2:3');
        expect(charts.getChart).not.toHaveBeenCalled();
        const markup = ctx.editMessageReplyMarkup.mock.calls[0][0];
        expect(markup.inline_keyboard[0].map((b) => b.callback_data)).toEqual(['st:10:3', 'st:11:3']);
        expect(markup.inline_keyboard[1][2].text.startsWith('✓')).toBe(true);
        expect(markup.inline_keyboard[2][3].text.startsWith('✓')).toBe(true);
        expect(ctx.replyWithPhoto).not.toHaveBeenCalled();
        expect(ctx.answerCbQuery).toHaveBeenCalled();
    });
    it('a group tap whose edit fails sends a fresh picker message, not an error', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ data: 'sg:1:2:1' });
        ctx.editMessageReplyMarkup = jest.fn().mockRejectedValue(new Error('message to edit not found'));
        await handler.handleGroupCallback(ctx, '1:2:1');
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'by_category', period: 'this_month' });
        expect(ctx.replyWithPhoto).toHaveBeenCalledTimes(1);
        const markup = ctx.replyWithPhoto.mock.calls[0][1].reply_markup;
        expect(markup.inline_keyboard[0].map((b) => b.callback_data)).toEqual(['st:1:1', 'st:5:1', 'st:3:1', 'st:4:1', 'st:9:1']);
        expect(ctx.reply).not.toHaveBeenCalled();
    });
    it('tapping the already-shown group (message is not modified) is a no-op, no new photo, no render', async () => {
        const { handler, charts } = make();
        const ctx = makeCtx({ data: 'sg:0:0:1' });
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
        const ctx = makeCtx({ data: 'sg:9:0:0' });
        ctx.editMessageReplyMarkup = jest.fn();
        await handler.handleGroupCallback(ctx, '9:0:0');
        expect(ctx.editMessageReplyMarkup).not.toHaveBeenCalled();
        expect(charts.getChart).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=stats.handler.spec.js.map