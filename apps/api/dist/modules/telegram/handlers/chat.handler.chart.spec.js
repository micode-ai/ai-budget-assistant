"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chat_handler_1 = require("./chat.handler");
const attachment = { kind: 'chart', request: { type: 'by_category', period: 'this_month' } };
function setup(response) {
    const chatService = { chat: jest.fn().mockResolvedValue(response) };
    const linkService = { updateConversationId: jest.fn() };
    const prisma = { accountMember: { findMany: jest.fn().mockResolvedValue([{ account: { id: 'a', name: 'Home', currencyCode: 'PLN' } }]) } };
    const subs = { trackAiUsage: jest.fn() };
    const cache = { set: jest.fn(), get: jest.fn(), del: jest.fn() };
    const order = [];
    const delivery = { deliver: jest.fn(async () => { order.push('chart'); }) };
    const ctx = {
        userState: { userId: 'u1', accountId: 'a', accountRole: 'owner', conversationId: 'c', language: 'en', telegramUserId: 't1', accountName: 'Home' },
        chat: { id: 555 },
        reply: jest.fn(async () => { order.push('text'); }),
    };
    const handler = new chat_handler_1.ChatHandler(chatService, linkService, prisma, subs, cache, delivery);
    return { handler, ctx, delivery, order, chatService };
}
describe('Telegram chat handler — chart attachment', () => {
    it('sends the chart after the text reply', async () => {
        const { handler, ctx, delivery, order } = setup({ message: 'Here', conversationId: 'c', attachment });
        await handler.processMessage(ctx, 'show me a chart');
        expect(order).toEqual(['text', 'chart']);
        expect(delivery.deliver).toHaveBeenCalledWith('telegram', '555', 'u1', 'a', attachment.request, 'en');
    });
    it('passes supportsChartAttachments to chat()', async () => {
        const h = setup({ message: 'x', conversationId: 'c' });
        await h.handler.processMessage(h.ctx, 'hi');
        expect(h.chatService.chat.mock.calls[0][9]).toEqual({ supportsChartAttachments: true });
    });
    it('does nothing extra without an attachment', async () => {
        const { handler, ctx, delivery } = setup({ message: 'Hi', conversationId: 'c' });
        await handler.processMessage(ctx, 'hi');
        expect(delivery.deliver).not.toHaveBeenCalled();
    });
    it('does not render a chart alongside a pending confirmation', async () => {
        const { handler, ctx, delivery } = setup({ message: 'ok?', conversationId: 'c', pendingAction: { id: 'x' }, attachment });
        await handler.processMessage(ctx, 'x');
        expect(delivery.deliver).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=chat.handler.chart.spec.js.map