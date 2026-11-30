import { ChatHandler } from './chat.handler';

const attachment = { kind: 'chart', request: { type: 'spending_period', period: 'last_month' } };

describe('Slack chat handler — chart attachment', () => {
  function setup(response: any) {
    const order: string[] = [];
    const chatService: any = { chat: jest.fn().mockResolvedValue(response) };
    const link: any = { updateConversationId: jest.fn() };
    const prisma: any = { accountMember: { findMany: jest.fn().mockResolvedValue([]) } };
    const subs: any = { trackAiUsage: jest.fn() };
    const client: any = { replyText: jest.fn(async () => { order.push('text'); }), replyButtons: jest.fn(), postPlaceholder: jest.fn() };
    const redis: any = { set: jest.fn() };
    const delivery: any = { deliver: jest.fn(async () => { order.push('chart'); }) };
    const handler = new ChatHandler(chatService, link, prisma, subs, client, redis, delivery, { loadFiles: jest.fn() } as any);
    const state: any = { userId: 'u1', accountId: 'a', conversationId: 'c', slackTeamId: 'T1', channel: 'D9', slackUserId: 'U1', language: 'en', accountName: 'Home' };
    return { handler, state, delivery, order, chatService };
  }

  it('passes supportsChartAttachments to chat()', async () => {
    const h = setup({ message: 'x', conversationId: 'c' });
    await h.handler.handleText('hi', h.state, '1.1');
    expect(h.chatService.chat.mock.calls[0][9]).toEqual({ supportsChartAttachments: true });
  });

  it('sends the chart to <teamId>:<channel> after the text', async () => {
    const { handler, state, delivery, order } = setup({ message: 'ok', conversationId: 'c', attachment });
    await handler.handleText('chart', state, '123.4');
    expect(order).toEqual(['text', 'chart']);
    expect(delivery.deliver).toHaveBeenCalledWith('slack', 'T1:D9', 'u1', 'a', attachment.request, 'en');
  });
});
