"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const telegram_bot_service_1 = require("./telegram-bot.service");
const digest_channel_registry_1 = require("../voice-digest/digest-channel.registry");
function makeService(bot) {
    const deps = new Array(10).fill(undefined);
    const service = new telegram_bot_service_1.TelegramBotService(...deps);
    service.bot = bot;
    return service;
}
describe('TelegramBotService.sendDigest', () => {
    it('throws DigestUnavailableError when the bot never started', async () => {
        const service = makeService(null);
        await expect(service.sendDigest('chat-1', null, 'hello')).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
    });
    it('sends voice then text when audio is present', async () => {
        const sendVoice = jest.fn().mockResolvedValue(undefined);
        const sendMessage = jest.fn().mockResolvedValue(undefined);
        const service = makeService({ telegram: { sendVoice, sendMessage } });
        const audio = Buffer.from('bytes');
        await service.sendDigest('chat-1', audio, 'Weekly digest text');
        expect(sendVoice).toHaveBeenCalledWith('chat-1', { source: audio, filename: 'digest.ogg' });
        expect(sendMessage).toHaveBeenCalledWith('chat-1', 'Weekly digest text');
        expect(sendVoice.mock.invocationCallOrder[0]).toBeLessThan(sendMessage.mock.invocationCallOrder[0]);
    });
    it('sends only the text when there is no audio', async () => {
        const sendVoice = jest.fn().mockResolvedValue(undefined);
        const sendMessage = jest.fn().mockResolvedValue(undefined);
        const service = makeService({ telegram: { sendVoice, sendMessage } });
        await service.sendDigest('chat-1', null, 'Text-only digest');
        expect(sendVoice).not.toHaveBeenCalled();
        expect(sendMessage).toHaveBeenCalledWith('chat-1', 'Text-only digest');
    });
});
//# sourceMappingURL=telegram-bot.service.digest.spec.js.map