"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const support_telegram_controller_1 = require("./support-telegram.controller");
describe('SupportTelegramController', () => {
    let service;
    let cache;
    let controller;
    const res = () => ({ sendStatus: jest.fn() });
    const req = (body = { update_id: 1 }) => ({ headers: { 'x-telegram-bot-api-secret-token': 's' }, body });
    beforeEach(() => {
        service = { verifySecret: jest.fn().mockReturnValue(true), handleUpdate: jest.fn().mockResolvedValue(undefined) };
        cache = { setIfAbsentStrict: jest.fn().mockResolvedValue(true) };
        controller = new support_telegram_controller_1.SupportTelegramController(service, cache);
    });
    it('answers 403 on a bad secret and does nothing else', async () => {
        service.verifySecret.mockReturnValue(false);
        const r = res();
        await controller.handleWebhook(req(), r);
        expect(r.sendStatus).toHaveBeenCalledWith(403);
        expect(service.handleUpdate).not.toHaveBeenCalled();
    });
    it('answers 200 before handling resolves', async () => {
        let finish;
        service.handleUpdate.mockReturnValue(new Promise((r) => (finish = r)));
        const r = res();
        const p = controller.handleWebhook(req(), r);
        await new Promise((x) => setImmediate(x));
        expect(r.sendStatus).toHaveBeenCalledWith(200);
        expect(service.handleUpdate).toHaveBeenCalledTimes(1);
        finish();
        await p;
    });
    it('handles a duplicate update_id once', async () => {
        cache.setIfAbsentStrict.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await controller.handleWebhook(req(), res());
        await controller.handleWebhook(req(), res());
        expect(cache.setIfAbsentStrict).toHaveBeenCalledWith('support-tg:update:1', 86400);
        expect(service.handleUpdate).toHaveBeenCalledTimes(1);
    });
    it('still handles the update when Redis errors', async () => {
        cache.setIfAbsentStrict.mockRejectedValue(new Error('redis down'));
        await controller.handleWebhook(req(), res());
        expect(service.handleUpdate).toHaveBeenCalledTimes(1);
    });
    it('swallows a handler failure (already acked)', async () => {
        service.handleUpdate.mockRejectedValue(new Error('boom'));
        const r = res();
        await expect(controller.handleWebhook(req(), r)).resolves.toBeUndefined();
        expect(r.sendStatus).toHaveBeenCalledWith(200);
    });
});
//# sourceMappingURL=support-telegram.controller.spec.js.map