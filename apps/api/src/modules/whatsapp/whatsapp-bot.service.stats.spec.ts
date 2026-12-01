import { parseCommand } from './helpers/parse-command';
import { t } from './helpers/i18n';

describe('stats command parsing and help', () => {
  it('parses stats (with or without slash) only as the whole message', () => {
    expect(parseCommand('stats')).toEqual({ command: 'stats', args: '' });
    expect(parseCommand('/Stats')).toEqual({ command: 'stats', args: '' });
    expect(parseCommand('stats for last week please')).toBeNull();
  });

  it('every locale help text lists stats', () => {
    for (const l of ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br']) {
      expect(t('helpText', l)).toContain('📊 stats — ');
    }
  });
});

import { WhatsAppBotService } from './whatsapp-bot.service';

function build() {
  const statsHandler = { handle: jest.fn().mockResolvedValue(undefined), handleCallback: jest.fn().mockResolvedValue(undefined), handleAltCallback: jest.fn().mockResolvedValue(undefined) };
  const link = {
    userId: 'u', defaultAccountId: 'a', accountRole: 'editor', conversationId: null,
    user: { currencyCode: 'USD', language: 'en' },
  };
  const linkService = { getLink: jest.fn().mockResolvedValue(link), updateLastInbound: jest.fn().mockResolvedValue(undefined) };
  const unused = {};
  const service = new WhatsAppBotService(
    linkService as never, { sendText: jest.fn() } as never, unused as never,
    { handleText: jest.fn() } as never, unused as never, unused as never, unused as never, unused as never,
    { handleItemEditInput: jest.fn().mockResolvedValue(false), handleFuelOdometerInput: jest.fn().mockResolvedValue(false), handleDateInput: jest.fn().mockResolvedValue(false) } as never,
    unused as never, unused as never, { takeDigestRecipient: jest.fn() } as never,
    { set: jest.fn().mockResolvedValue('OK') } as never, unused as never, unused as never,
    statsHandler as never,
  );
  const chatHandler = { handleConfirmCallback: jest.fn() };
  (service as unknown as { chatHandler: unknown }).chatHandler = chatHandler;
  return { service, statsHandler, chatHandler };
}

function body(msg: any) {
  return { entry: [{ changes: [{ value: { contacts: [{ profile: { name: 'N' } }], messages: [{ from: '48500600700', id: 'wamid.s.1', timestamp: '1', ...msg }] } }] }] } as never;
}

describe('stats routing', () => {
  it('text "stats" reaches StatsHandler.handle', async () => {
    const { service, statsHandler } = build();
    await service.handleUpdate(body({ type: 'text', text: { body: 'stats' } }));
    expect(statsHandler.handle).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u' }));
  });

  it('list reply st--t--2--1 reaches handleCallback with the payload', async () => {
    const { service, statsHandler } = build();
    await service.handleUpdate(body({ type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: 'st--t--2--1', title: 'x' } } }));
    expect(statsHandler.handleCallback).toHaveBeenCalledWith('t--2--1', expect.objectContaining({ userId: 'u' }));
  });

  it('button reply cha--<id> reaches handleAltCallback, not the AI confirm', async () => {
    const { service, statsHandler, chatHandler } = build();
    await service.handleUpdate(body({ type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'cha--abcd1234abcd1234', title: 'x' } } }));
    expect(statsHandler.handleAltCallback).toHaveBeenCalledWith('abcd1234abcd1234', expect.objectContaining({ userId: 'u' }));
    expect(chatHandler.handleConfirmCallback).not.toHaveBeenCalled();
  });
});
