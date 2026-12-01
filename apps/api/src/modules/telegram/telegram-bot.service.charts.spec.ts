import { TelegramBotService } from './telegram-bot.service';

/** Captures the callback_query listener registerHandlers() installs, with handler mocks. */
function callbackRouter() {
  const svc = Object.create(TelegramBotService.prototype) as TelegramBotService;
  const listeners: Record<string, (ctx: unknown) => Promise<void>> = {};
  const bot = {
    command: jest.fn(),
    on: jest.fn((event: string, fn: (ctx: unknown) => Promise<void>) => {
      listeners[event] = fn;
    }),
  };
  const statsHandler = {
    handleCallback: jest.fn(),
    handleGroupCallback: jest.fn(),
    handleAltCallback: jest.fn(),
  };
  const chatHandler = { handleConfirmCallback: jest.fn(), handleRejectCallback: jest.fn() };
  Object.assign(svc, { bot, statsHandler, chatHandler });
  (svc as unknown as { registerHandlers(): void }).registerHandlers();
  const tap = (data: string) => listeners['callback_query']({ callbackQuery: { data } });
  return { tap, statsHandler, chatHandler };
}

describe('Telegram callback routing for ad-hoc chart alternatives', () => {
  it('cha:<id> reaches StatsHandler.handleAltCallback, not the AI confirm', async () => {
    const { tap, statsHandler, chatHandler } = callbackRouter();
    await tap('cha:abcd1234');
    expect(statsHandler.handleAltCallback).toHaveBeenCalledWith(expect.anything(), 'abcd1234');
    expect(chatHandler.handleConfirmCallback).not.toHaveBeenCalled();
  });

  it('ca:<id> still reaches the AI chat confirm', async () => {
    const { tap, statsHandler, chatHandler } = callbackRouter();
    await tap('ca:abcd1234');
    expect(chatHandler.handleConfirmCallback).toHaveBeenCalledWith(expect.anything(), 'abcd1234');
    expect(statsHandler.handleAltCallback).not.toHaveBeenCalled();
  });
});
