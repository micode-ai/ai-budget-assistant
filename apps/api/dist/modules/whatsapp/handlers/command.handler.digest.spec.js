"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const command_handler_1 = require("./command.handler");
const i18n_1 = require("../helpers/i18n");
const USER = {
    userId: 'user-1',
    accountId: 'acc-1',
    accountRole: 'editor',
    conversationId: null,
    currencyCode: 'PLN',
    language: 'en',
    waPhoneNumber: '+48500600700',
};
function make(enableFrom) {
    const client = { sendText: jest.fn().mockResolvedValue(undefined) };
    const voiceDigestService = {
        enableFrom,
        getSettings: jest.fn().mockResolvedValue({ day: 1, hour: 8 }),
        disable: jest.fn(),
        runForUser: jest.fn(),
    };
    const handler = new command_handler_1.CommandHandler({}, client, {}, {}, voiceDigestService, { setIfAbsent: jest.fn() });
    return { handler, client, voiceDigestService };
}
describe('WhatsApp CommandHandler.handleDigest on', () => {
    it('replies digestUnavailable and does not confirm when the template is not configured', async () => {
        const { handler, client, voiceDigestService } = make(jest.fn().mockResolvedValue(false));
        await handler.handleDigest('on', USER);
        expect(voiceDigestService.enableFrom).toHaveBeenCalledWith('user-1', 'whatsapp');
        expect(voiceDigestService.getSettings).not.toHaveBeenCalled();
        expect(client.sendText).toHaveBeenCalledTimes(1);
        expect(client.sendText).toHaveBeenCalledWith('+48500600700', (0, i18n_1.t)('digestUnavailable', 'en'));
    });
    it('confirms the schedule when enabling succeeded', async () => {
        const { handler, client } = make(jest.fn().mockResolvedValue(true));
        await handler.handleDigest('on', USER);
        expect(client.sendText).toHaveBeenCalledWith('+48500600700', (0, i18n_1.t)('digestOn', 'en', { day: (0, i18n_1.t)('weekday1', 'en'), hour: '08:00' }));
    });
});
//# sourceMappingURL=command.handler.digest.spec.js.map