import { ChatHandler } from './chat.handler';

const attachment = { kind: 'receipt', expenseId: 'e1' };
const photo = (i: number) => ({ buffer: Buffer.from('x'), mimeType: 'image/jpeg', filename: `r-${i}.jpg`, index: i, isPhoto: true });
const pdf = { buffer: Buffer.from('p'), mimeType: 'application/pdf', filename: 'r.pdf', index: 1, isPhoto: false };

function setup(files: any[] | Error) {
  const order: string[] = [];
  const chatService: any = { chat: jest.fn().mockResolvedValue({ message: 'Here it is', conversationId: 'c', attachment }) };
  const linkService: any = { updateConversationId: jest.fn() };
  const prisma: any = { accountMember: { findMany: jest.fn().mockResolvedValue([{ account: { id: 'a', name: 'Home', currencyCode: 'PLN' } }]) } };
  const receipts: any = { loadFiles: files instanceof Error ? jest.fn().mockRejectedValue(files) : jest.fn().mockResolvedValue(files) };
  const ctx: any = {
    userState: { userId: 'u1', accountId: 'a', accountRole: 'owner', conversationId: 'c', language: 'en', telegramUserId: 't1', accountName: 'Home' },
    chat: { id: 555 },
    reply: jest.fn(async (t: string) => { order.push(`text:${t}`); }),
    replyWithPhoto: jest.fn(async () => { order.push('photo'); }),
    replyWithMediaGroup: jest.fn(async (m: any[]) => { order.push(`album:${m.length}`); }),
    replyWithDocument: jest.fn(async () => { order.push('doc'); }),
  };
  const handler = new ChatHandler(chatService, linkService, prisma, { trackAiUsage: jest.fn() } as any, { set: jest.fn(), get: jest.fn() } as any, { deliver: jest.fn() } as any, receipts);
  return { handler, ctx, order, receipts };
}

describe('Telegram chat handler — receipt attachment', () => {
  it('sends a single photo after the text, loaded for the chat account', async () => {
    const { handler, ctx, order, receipts } = setup([photo(1)]);
    await handler.processMessage(ctx, 'show the receipt');
    expect(receipts.loadFiles).toHaveBeenCalledWith('a', 'e1');
    expect(order).toEqual(['text:Here it is', 'photo']);
  });

  it('sends a long receipt as one album and a PDF as a document', async () => {
    const a = setup([photo(1), photo(2), photo(3)]);
    await a.handler.processMessage(a.ctx, 'x');
    expect(a.order).toEqual(['text:Here it is', 'album:3']);
    const b = setup([pdf]);
    await b.handler.processMessage(b.ctx, 'x');
    expect(b.order).toEqual(['text:Here it is', 'doc']);
  });

  it('falls back to a text when the receipt is gone or the send fails', async () => {
    const a = setup([]);
    await a.handler.processMessage(a.ctx, 'x');
    expect(a.order[1]).toMatch(/^text:I could not send the receipt/);
    const b = setup(new Error('boom'));
    await b.handler.processMessage(b.ctx, 'x');
    expect(b.order[1]).toMatch(/^text:I could not send the receipt/);
  });
});
