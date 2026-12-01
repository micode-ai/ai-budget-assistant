"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const slack_bot_service_1 = require("./slack-bot.service");
const parse_command_1 = require("./helpers/parse-command");
const i18n_1 = require("./helpers/i18n");
function build() {
    const statsHandler = { handle: jest.fn().mockResolvedValue(undefined), handleCallback: jest.fn().mockResolvedValue(undefined) };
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
    const noop = {};
    const service = new slack_bot_service_1.SlackBotService(linkService, client, noop, { handleText: jest.fn() }, noop, noop, noop, noop, photo, noop, { set: jest.fn().mockResolvedValue('OK') }, noop, statsHandler);
    return { service, statsHandler };
}
describe('stats routing', () => {
    it('text "stats" reaches StatsHandler.handle', async () => {
        const { service, statsHandler } = build();
        await service.handleEvent({
            type: 'event_callback', team_id: 'T1', event_id: 'E1',
            event: { type: 'message', channel: 'D1', channel_type: 'im', user: 'U1', ts: '1', text: 'stats' },
        });
        expect(statsHandler.handle).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u' }));
    });
    it('button st_2_1 reaches handleCallback with the payload', async () => {
        const { service, statsHandler } = build();
        await service.handleInteractivity({
            type: 'block_actions', user: { id: 'U1', team_id: 'T1' }, channel: { id: 'D1' },
            actions: [{ action_id: 'st_2_1' }],
        });
        expect(statsHandler.handleCallback).toHaveBeenCalledWith('2_1', expect.objectContaining({ userId: 'u' }));
    });
});
describe('stats parsing and help', () => {
    it('parses stats only as the whole message', () => {
        expect((0, parse_command_1.parseCommand)('stats')).toEqual({ command: 'stats', args: '' });
        expect((0, parse_command_1.parseCommand)('/Stats')).toEqual({ command: 'stats', args: '' });
        expect((0, parse_command_1.parseCommand)('stats for last week please')).toBeNull();
    });
    it('every locale help text lists stats and has a DM-only reply', () => {
        for (const l of ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br']) {
            expect((0, i18n_1.t)('helpText', l)).toContain('📊 stats — ');
            expect((0, i18n_1.t)('statsDmOnly', l)).not.toBe('statsDmOnly');
        }
    });
});
//# sourceMappingURL=slack-bot.service.stats.spec.js.map