"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const telegraf_1 = require("telegraf");
const telegram_digest_sender_1 = require("./telegram-digest.sender");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
function makeBotService(impl) {
    return { sendDigest: jest.fn(impl ?? (() => Promise.resolve())) };
}
function makeLinkService(link) {
    return { getLinkByUserId: jest.fn().mockResolvedValue(link) };
}
describe('TelegramDigestSender', () => {
    it('registers itself on the channel registry on module init', () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, makeBotService(), makeLinkService(null));
        sender.onModuleInit();
        expect(registry.get('telegram')).toBe(sender);
    });
    it('sends the voice then the text and resolves "sent"', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const botService = makeBotService();
        const linkService = makeLinkService({ telegramUserId: 'tg-1', defaultAccountId: 'acc-1' });
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, botService, linkService);
        const audio = Buffer.from('voice-bytes');
        const result = await sender.send({ userId: 'user-1', lang: 'en', text: 'Weekly digest', audio });
        expect(result).toBe('sent');
        expect(botService.sendDigest).toHaveBeenCalledWith('tg-1', audio, 'Weekly digest');
    });
    it('maps a Telegraf 403 (blocked) error to DigestBlockedError', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const blockedError = new telegraf_1.TelegramError({ error_code: 403, description: 'Forbidden: bot was blocked by the user' });
        const botService = makeBotService(() => Promise.reject(blockedError));
        const linkService = makeLinkService({ telegramUserId: 'tg-1', defaultAccountId: 'acc-1' });
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, botService, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestBlockedError);
    });
    it('throws DigestUnavailableError when the user has no Telegram link', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, makeBotService(), makeLinkService(null));
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBeInstanceOf(digest_channel_registry_1.DigestUnavailableError);
    });
    it('propagates DigestUnavailableError unchanged when the bot never started (not misclassified as blocked)', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const unavailable = new digest_channel_registry_1.DigestUnavailableError('Telegram bot is not configured');
        const botService = makeBotService(() => Promise.reject(unavailable));
        const linkService = makeLinkService({ telegramUserId: 'tg-1', defaultAccountId: 'acc-1' });
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, botService, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBe(unavailable);
    });
    it('propagates a non-blocked, non-unavailable error unchanged', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const boom = new Error('network blip');
        const botService = makeBotService(() => Promise.reject(boom));
        const linkService = makeLinkService({ telegramUserId: 'tg-1', defaultAccountId: 'acc-1' });
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, botService, linkService);
        await expect(sender.send({ userId: 'user-1', lang: 'en', text: 'hi', audio: null })).rejects.toBe(boom);
    });
    it('isLinked/accountIdFor reflect the link service', async () => {
        const registry = new digest_channel_registry_1.DigestChannelRegistry();
        const linkService = makeLinkService({ telegramUserId: 'tg-1', defaultAccountId: 'acc-1' });
        const sender = new telegram_digest_sender_1.TelegramDigestSender(registry, makeBotService(), linkService);
        await expect(sender.isLinked('user-1')).resolves.toBe(true);
        await expect(sender.accountIdFor('user-1')).resolves.toBe('acc-1');
    });
});
//# sourceMappingURL=telegram-digest.sender.spec.js.map