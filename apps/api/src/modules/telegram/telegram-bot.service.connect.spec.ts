const getMe = jest.fn();
const launch = jest.fn();
const options: unknown[] = [];

jest.mock('telegraf', () => ({
  ...jest.requireActual('telegraf'),
  Telegraf: class {
    telegram = { getMe, deleteWebhook: jest.fn().mockResolvedValue(true), setMyCommands: jest.fn().mockResolvedValue(true) };
    launch = launch;
    catch = jest.fn();
    stop = jest.fn(() => {
      throw new Error('Bot is not running!');
    });
    constructor(_token: string, opts: unknown) {
      options.push(opts);
    }
  },
}));

import { TelegramBotService } from './telegram-bot.service';

function build(sendMessage = jest.fn().mockResolvedValue(true)) {
  const config = { get: (k: string) => (k === 'TELEGRAM_BOT_TOKEN' ? 't' : undefined) };
  const args = [config, ...Array(15).fill({}), { sendMessage }];
  const svc = new (TelegramBotService as unknown as new (...a: unknown[]) => TelegramBotService)(...args);
  const inner = svc as unknown as Record<string, unknown>;
  inner.registerMiddleware = jest.fn();
  inner.registerHandlers = jest.fn();
  for (const m of ['log', 'warn', 'error']) (inner.logger as Record<string, unknown>)[m] = jest.fn();
  return { svc, sendMessage };
}

describe('TelegramBotService connection', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    getMe.mockReset().mockResolvedValue({ username: 'bot' });
    launch.mockReset().mockReturnValue(new Promise(() => undefined));
    options.length = 0;
  });
  afterEach(() => jest.useRealTimers());

  it('can send but does not poll in the standby copy of a deploy (ABA-1122)', async () => {
    process.env.API_STANDBY = 'true';
    const { svc } = build();
    try {
      await svc.onModuleInit();
    } finally {
      delete process.env.API_STANDBY;
    }
    expect(launch).not.toHaveBeenCalled();
    expect(svc.getConnectionStatus().status).toBe('ok');
    expect(svc.getBotUsername()).toBe('bot');
  });

  it('connects over IPv4 only', async () => {
    const { svc } = build();
    await svc.onModuleInit();
    const opts = options[0] as { telegram: { agent: { options: { family: number } } } };
    expect(opts.telegram.agent.options.family).toBe(4);
    expect(svc.getConnectionStatus().status).toBe('ok');
  });

  it('retries a failed start by itself, without an alert for one blip', async () => {
    getMe.mockRejectedValueOnce(new Error('net'));
    const { svc, sendMessage } = build();
    await svc.onModuleInit();
    expect(svc.getConnectionStatus().status).toBe('down');
    await jest.advanceTimersByTimeAsync(5_000);
    expect(svc.getConnectionStatus().status).toBe('ok');
    expect(launch).toHaveBeenCalledTimes(1);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('alerts once after three failures, then reports recovery', async () => {
    getMe.mockRejectedValue(new Error('net <x>'));
    const { svc, sendMessage } = build();
    await svc.onModuleInit();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage.mock.calls[0][0]).toContain('DOWN');
    expect(sendMessage.mock.calls[0][0]).toContain('&lt;x&gt;');
    getMe.mockResolvedValue({ username: 'bot' });
    await jest.advanceTimersByTimeAsync(100_000);
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage.mock.calls[1][0]).toContain('back');
  });

  it('repeats an alert that was not delivered', async () => {
    getMe.mockRejectedValue(new Error('net'));
    const { svc, sendMessage } = build(jest.fn().mockResolvedValueOnce(false).mockResolvedValue(true));
    await svc.onModuleInit();
    await jest.advanceTimersByTimeAsync(200_000);
    expect(sendMessage).toHaveBeenCalledTimes(2);
  });

  it('relaunches when polling dies later', async () => {
    launch.mockRejectedValueOnce(new Error('409 Conflict'));
    const { svc } = build();
    await svc.onModuleInit();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(launch).toHaveBeenCalledTimes(2);
    expect(svc.getConnectionStatus().status).toBe('ok');
  });

  it('alerts when polling keeps dying right after launch', async () => {
    launch.mockImplementation(() => Promise.reject(new Error('409 Conflict')));
    const { svc, sendMessage } = build();
    await svc.onModuleInit();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    await svc.onModuleDestroy();
  });

  it('stops retrying on shutdown and survives stop() before polling', async () => {
    getMe.mockRejectedValue(new Error('net'));
    const { svc } = build();
    await svc.onModuleInit();
    await expect(svc.onModuleDestroy()).resolves.toBeUndefined();
    await jest.advanceTimersByTimeAsync(300_000);
    expect(getMe).toHaveBeenCalledTimes(1);
  });
});
