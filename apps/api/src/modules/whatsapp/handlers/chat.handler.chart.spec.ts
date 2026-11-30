import { ChatHandler } from './chat.handler';

const attachment = { kind: 'chart', request: { type: 'budgets', period: 'this_month' } };

describe('WhatsApp chat handler — chart attachment', () => {
  function setup(response: any) {
    const order: string[] = [];
    const chatService: any = { chat: jest.fn().mockResolvedValue(response) };
    const link: any = { updateConversationId: jest.fn() };
    const prisma: any = { accountMember: { findMany: jest.fn().mockResolvedValue([]) } };
    const subs: any = { trackAiUsage: jest.fn() };
    const client: any = { sendText: jest.fn(async () => { order.push('text'); }), sendButtons: jest.fn() };
    const redis: any = { set: jest.fn() };
    const delivery: any = { deliver: jest.fn(async () => { order.push('chart'); }) };
    const handler = new ChatHandler(chatService, link, prisma, subs, client, redis, delivery, { loadFiles: jest.fn() } as any);
    const state: any = { userId: 'u1', accountId: 'a', conversationId: 'c', waPhoneNumber: '4850', language: 'pl', accountName: 'Home' };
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
