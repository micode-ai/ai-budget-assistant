"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const slack_oauth_controller_1 = require("./slack-oauth.controller");
function mockRes() {
    const res = {};
    res.status = ((c) => { res._status = c; return res; });
    res.send = ((b) => { res._body = b; return res; });
    res.redirect = ((url) => { res._redirect = url; });
    return res;
}
describe('SlackOAuthController', () => {
    let controller;
    let oauth;
    let installations;
    let redis;
    beforeEach(() => {
        oauth = {
            isConfigured: jest.fn().mockReturnValue(true),
            buildAuthorizeUrl: jest.fn().mockReturnValue('https://slack.com/oauth/v2/authorize?state=S'),
            exchangeCode: jest.fn(),
        };
        installations = { upsert: jest.fn().mockResolvedValue(undefined) };
        redis = { set: jest.fn().mockResolvedValue('OK'), del: jest.fn() };
        controller = new slack_oauth_controller_1.SlackOAuthController(oauth, installations, redis);
    });
    it('install: stores a state and redirects to the authorize URL', async () => {
        const res = mockRes();
        await controller.install(res);
        expect(redis.set).toHaveBeenCalled();
        expect(res._redirect).toBe('https://slack.com/oauth/v2/authorize?state=S');
    });
    it('callback: rejects an unknown state without upserting', async () => {
        redis.del.mockResolvedValue(0);
        const res = mockRes();
        await controller.callback('code123', 'BADSTATE', undefined, res);
        expect(res._status).toBe(400);
        expect(installations.upsert).not.toHaveBeenCalled();
    });
    it('callback: valid state exchanges the code and upserts the installation', async () => {
        redis.del.mockResolvedValue(1);
        oauth.exchangeCode.mockResolvedValue({ teamId: 'T1', teamName: 'Acme', botToken: 'xoxb-1', botUserId: 'U1' });
        const res = mockRes();
        await controller.callback('code123', 'GOODSTATE', undefined, res);
        expect(oauth.exchangeCode).toHaveBeenCalledWith('code123');
        expect(installations.upsert).toHaveBeenCalledWith(expect.objectContaining({ teamId: 'T1', botTokenPlain: 'xoxb-1', botUserId: 'U1' }));
        expect(res._status).toBe(200);
    });
    it('callback: cancelled install (error param) returns 400 and does not upsert', async () => {
        const res = mockRes();
        await controller.callback(undefined, undefined, 'access_denied', res);
        expect(res._status).toBe(400);
        expect(installations.upsert).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=slack-oauth.controller.spec.js.map