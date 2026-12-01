"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = require("crypto");
const slack_bot_controller_1 = require("./slack-bot.controller");
const SECRET = 'sig_secret';
function mockRes() {
    const res = {};
    res.status = ((c) => { res._status = c; return res; });
    res.send = ((b) => { res._body = b; return res; });
    res.sendStatus = ((c) => { res._status = c; return res; });
    return res;
}
function signedReq(body) {
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = 'v0=' + (0, crypto_1.createHmac)('sha256', SECRET).update(`v0:${ts}:${body}`).digest('hex');
    return {
        rawBody: Buffer.from(body),
        body: JSON.parse(body),
        headers: { 'x-slack-request-timestamp': ts, 'x-slack-signature': sig },
    };
}
describe('SlackBotController', () => {
    let controller;
    let botService;
    beforeEach(() => {
        botService = { handleEvent: jest.fn().mockResolvedValue(undefined), handleInteractivity: jest.fn().mockResolvedValue(undefined) };
        const config = { get: (k) => (k === 'SLACK_SIGNING_SECRET' ? SECRET : '') };
        controller = new slack_bot_controller_1.SlackBotController(botService, config);
    });
    it('echoes the url_verification challenge', async () => {
        const req = signedReq(JSON.stringify({ type: 'url_verification', challenge: 'abc' }));
        const res = mockRes();
        await controller.events(req, res);
        expect(res._body).toBe('abc');
        expect(botService.handleEvent).not.toHaveBeenCalled();
    });
    it('rejects a bad signature with 401', async () => {
        const req = signedReq(JSON.stringify({ type: 'event_callback' }));
        req.headers['x-slack-signature'] = 'v0=deadbeef';
        const res = mockRes();
        await controller.events(req, res);
        expect(res._status).toBe(401);
        expect(botService.handleEvent).not.toHaveBeenCalled();
    });
    it('ACKs 200 and dispatches an event_callback', async () => {
        const req = signedReq(JSON.stringify({ type: 'event_callback', event: { type: 'message' } }));
        const res = mockRes();
        await controller.events(req, res);
        expect(res._status).toBe(200);
        expect(botService.handleEvent).toHaveBeenCalled();
    });
});
//# sourceMappingURL=slack-bot.controller.spec.js.map