"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const whatsapp_bot_controller_1 = require("./whatsapp-bot.controller");
const whatsapp_bot_service_1 = require("./whatsapp-bot.service");
const APP_SECRET = 'test_app_secret';
const VERIFY_TOKEN = 'test_verify_token';
function mockRes() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.send = jest.fn().mockReturnValue(res);
    res.sendStatus = jest.fn().mockReturnValue(res);
    return res;
}
describe('WhatsAppBotController', () => {
    let controller;
    let botService;
    beforeEach(async () => {
        botService = { handleUpdate: jest.fn().mockResolvedValue(undefined) };
        const config = {
            get: jest.fn((key) => {
                if (key === 'WHATSAPP_VERIFY_TOKEN')
                    return VERIFY_TOKEN;
                if (key === 'WHATSAPP_APP_SECRET')
                    return APP_SECRET;
                return undefined;
            }),
        };
        const module = await testing_1.Test.createTestingModule({
            controllers: [whatsapp_bot_controller_1.WhatsAppBotController],
            providers: [
                { provide: whatsapp_bot_service_1.WhatsAppBotService, useValue: botService },
                { provide: config_1.ConfigService, useValue: config },
            ],
        }).compile();
        controller = module.get(whatsapp_bot_controller_1.WhatsAppBotController);
    });
    describe('GET /whatsapp/webhook (verify handshake)', () => {
        it('returns challenge when mode=subscribe and token matches', async () => {
            const res = mockRes();
            await controller.verify('subscribe', VERIFY_TOKEN, 'CHALLENGE_XYZ', res);
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.send).toHaveBeenCalledWith('CHALLENGE_XYZ');
        });
        it('returns 403 when token mismatches', async () => {
            const res = mockRes();
            await controller.verify('subscribe', 'wrong_token', 'X', res);
            expect(res.status).toHaveBeenCalledWith(403);
        });
        it('returns 403 when mode is not subscribe', async () => {
            const res = mockRes();
            await controller.verify('not_subscribe', VERIFY_TOKEN, 'X', res);
            expect(res.status).toHaveBeenCalledWith(403);
        });
    });
    describe('POST /whatsapp/webhook (signed events)', () => {
        it('returns 401 on missing rawBody', async () => {
            const res = mockRes();
            const req = { headers: {} };
            await controller.handle(req, res);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(botService.handleUpdate).not.toHaveBeenCalled();
        });
        it('returns 401 on bad signature', async () => {
            const res = mockRes();
            const req = {
                rawBody: Buffer.from('{"hello":"world"}'),
                headers: { 'x-hub-signature-256': 'sha256=deadbeef' },
                body: { hello: 'world' },
            };
            await controller.handle(req, res);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(botService.handleUpdate).not.toHaveBeenCalled();
        });
        it('ACKs 200 and dispatches on valid signature', async () => {
            const res = mockRes();
            const raw = Buffer.from('{"hello":"world"}', 'utf-8');
            const sig = 'sha256=' + (0, crypto_1.createHmac)('sha256', APP_SECRET).update(raw).digest('hex');
            const req = {
                rawBody: raw,
                headers: { 'x-hub-signature-256': sig },
                body: { hello: 'world' },
            };
            await controller.handle(req, res);
            expect(res.sendStatus).toHaveBeenCalledWith(200);
            await new Promise((r) => setImmediate(r));
            expect(botService.handleUpdate).toHaveBeenCalledWith({ hello: 'world' });
        });
    });
});
//# sourceMappingURL=whatsapp-bot.controller.spec.js.map