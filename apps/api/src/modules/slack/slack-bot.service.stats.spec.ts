import { SlackBotService } from './slack-bot.service';
import { parseCommand } from './helpers/parse-command';
import { t } from './helpers/i18n';

function build() {
  const statsHandler = { handle: jest.fn().mockResolvedValue(undefined), handleCallback: jest.fn().mockResolvedValue(undefined), handleAltCallback: jest.fn().mockResolvedValue(undefined) };
  const link = {
    userId: 'u', defaultAccountId: 'a', accountRole: 'editor', conversationId: null,
    user: { currencyCode: 'USD', language: 'en' },
  };
  const linkService = { getLink: jest.fn().mockResolvedValue(link), updateLastInbound: jest.fn().mockResolvedValue(undefined) };
  const client = { getBotUserId: jest.fn().mockResolvedValue('BBOT'), sendText: jest.fn() };
  const photo = {
    handleItemEditInput: jest.fn().mockResolvedValue(false),
    handleFuelOdometerInput: jest.fn().mockResolvedValue(false),
    handleDateInput: jest.fn().mockResolvedValue(false),
  };
  const noop = {} as never;
  const service = new SlackBotService(
    linkService as never, client as never, noop, { handleText: jest.fn() } as never, noop, noop, noop, noop,
    photo as never, noop, { set: jest.fn().mockResolvedValue('OK') } as never, noop, statsHandler as never,
  );
  return { service, statsHandler };
}

describe('stats routing', () => {
  it('text "stats" reaches StatsHandler.handle', async () => {
    const { service, statsHandler } = build();
    await service.handleEvent({
      type: 'event_callback', team_id: 'T1', event_id: 'E1',
      event: { type: 'message', channel: 'D1', channel_type: 'im', user: 'U1', ts: '1', text: 'stats' },
    } as never);
    expect(statsHandler.handle).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u' }));
  });

  it('button st_2_1 reaches handleCallback with the payload', async () => {
    const { service, statsHandler } = build();
    await service.handleInteractivity({
      type: 'block_actions', user: { id: 'U1', team_id: 'T1' }, channel: { id: 'D1' },
      actions: [{ action_id: 'st_2_1' }],
    } as never);
    expect(statsHandler.handleCallback).toHaveBeenCalledWith('2_1', expect.objectContaining({ userId: 'u' }));
  });

  it('button cha_<id> reaches handleAltCallback with the id', async () => {
    const { service, statsHandler } = build();
    await service.handleInteractivity({
      type: 'block_actions', user: { id: 'U1', team_id: 'T1' }, channel: { id: 'D1' },
      actions: [{ action_id: 'cha_abcd1234abcd1234' }],
    } as never);
    expect(statsHandler.handleAltCallback).toHaveBeenCalledWith('abcd1234abcd1234', expect.objectContaining({ userId: 'u' }));
  });
});

describe('stats parsing and help', () => {
  it('parses stats only as the whole message', () => {
    expect(parseCommand('stats')).toEqual({ command: 'stats', args: '' });
    expect(parseCommand('/Stats')).toEqual({ command: 'stats', args: '' });
    expect(parseCommand('stats for last week please')).toBeNull();
  });

  it('every locale help text lists stats and has a DM-only reply', () => {
    for (const l of ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br']) {
      expect(t('helpText', l)).toContain('📊 stats — ');
      expect(t('statsDmOnly', l)).not.toBe('statsDmOnly');
    }
  });
});
