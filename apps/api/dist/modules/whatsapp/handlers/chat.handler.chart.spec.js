"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chat_handler_1 = require("./chat.handler");
const attachment = { kind: 'chart', request: { type: 'budgets', period: 'this_month' } };
describe('WhatsApp chat handler — chart attachment', () => {
    function setup(response) {
        const order = [];
        const chatService = { chat: jest.fn().mockResolvedValue(response) };
        const link = { updateConversationId: jest.fn() };
        const prisma = { accountMember: { findMany: jest.fn().mockResolvedValue([]) } };
        const subs = { trackAiUsage: jest.fn() };
        const client = { sendText: jest.fn(async () => { order.push('text'); }), sendButtons: jest.fn() };
        const redis = { set: jest.fn() };
        const delivery = { deliver: jest.fn(async () => { order.push('chart'); }) };
        const handler = new chat_handler_1.ChatHandler(chatService, link, prisma, subs, client, redis, delivery);
        const state = { userId: 'u1', accountId: 'a', conversationId: 'c', waPhoneNumber: '4850', language: 'pl', accountName: 'Home' };
        return { handler, state, delivery, order, chatService };
    }
    it('sends the chart after the text', async () => {
        const { handler, state, delivery, order } = setup({ message: 'ok', conversationId: 'c', attachment });
        await handler.handleText('chart', state);
        expect(order).toEqual(['text', 'chart']);
        expect(delivery.deliver).toHaveBeenCalledWith('whatsapp', '4850', 'u1', 'a', attachment.request, 'pl');
    });
    it('passes supportsChartAttachments to chat()', async () => {
        const h = setup({ message: 'x', conversationId: 'c' });
        await h.handler.handleText('hi', h.state);
        expect(h.chatService.chat.mock.calls[0][9]).toEqual({ supportsChartAttachments: true });
    });
    it('skips the chart on a pending action', async () => {
        const { handler, state, delivery } = setup({ message: 'ok', conversationId: 'c', pendingAction: { id: 'p' }, attachment });
        await handler.handleText('chart', state);
        expect(delivery.deliver).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=chat.handler.chart.spec.js.map