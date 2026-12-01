"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const telegram_bot_service_1 = require("./telegram-bot.service");
function serviceWithSecret(secret) {
    const svc = Object.create(telegram_bot_service_1.TelegramBotService.prototype);
    svc.webhookSecret = secret;
    return svc;
}
describe('TelegramBotService.verifyWebhookSecret', () => {
    it('accepts only the exact secret in webhook mode', () => {
        const svc = serviceWithSecret('s3cret-token');
        expect(svc.verifyWebhookSecret('s3cret-token')).toBe(true);
        expect(svc.verifyWebhookSecret('s3cret-tokeN')).toBe(false);
        expect(svc.verifyWebhookSecret('short')).toBe(false);
        expect(svc.verifyWebhookSecret(undefined)).toBe(false);
    });
    it('rejects everything in long-polling mode, where Telegram never calls the webhook', () => {
        const svc = serviceWithSecret(null);
        expect(svc.verifyWebhookSecret(undefined)).toBe(false);
        expect(svc.verifyWebhookSecret('anything')).toBe(false);
    });
});
//# sourceMappingURL=telegram-bot.service.webhook.spec.js.map