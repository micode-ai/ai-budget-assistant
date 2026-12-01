"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const parse_command_1 = require("./helpers/parse-command");
const i18n_1 = require("./helpers/i18n");
describe('stats command parsing and help', () => {
    it('parses stats (with or without slash) only as the whole message', () => {
        expect((0, parse_command_1.parseCommand)('stats')).toEqual({ command: 'stats', args: '' });
        expect((0, parse_command_1.parseCommand)('/Stats')).toEqual({ command: 'stats', args: '' });
        expect((0, parse_command_1.parseCommand)('stats for last week please')).toBeNull();
    });
    it('every locale help text lists stats', () => {
        for (const l of ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br']) {
            expect((0, i18n_1.t)('helpText', l)).toContain('📊 stats — ');
        }
    });
});
const whatsapp_bot_service_1 = require("./whatsapp-bot.service");
function build() {
    const statsHandler = { handle: jest.fn().mockResolvedValue(undefined), handleCallback: jest.fn().mockResolvedValue(undefined) };
    const link = {
        userId: 'u', defaultAccountId: 'a', accountRole: 'editor', conversationId: null,
        user: { currencyCode: 'USD', language: 'en' },
    };
    const linkService = { getLink: jest.fn().mockResolvedValue(link), updateLastInbound: jest.fn().mockResolvedValue(undefined) };
    const unused = {};
    const service = new whatsapp_bot_service_1.WhatsAppBotService(linkService, { sendText: jest.fn() }, unused, { handleText: jest.fn() }, unused, unused, unused, unused, { handleItemEditInput: jest.fn().mockResolvedValue(false), handleFuelOdometerInput: jest.fn().mockResolvedValue(false), handleDateInput: jest.fn().mockResolvedValue(false) }, unused, unused, { takeDigestRecipient: jest.fn() }, { set: jest.fn().mockResolvedValue('OK') }, unused, unused, statsHandler);
    return { service, statsHandler };
}
function body(msg) {
    return { entry: [{ changes: [{ value: { contacts: [{ profile: { name: 'N' } }], messages: [{ from: '48500600700', id: 'wamid.s.1', timestamp: '1', ...msg }] } }] }] };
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
});
//# sourceMappingURL=whatsapp-bot.service.stats.spec.js.map