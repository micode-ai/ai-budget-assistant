"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_1 = require("@nestjs/common/constants");
const oauth_register_controller_1 = require("./oauth-register.controller");
const mcp_enabled_guard_1 = require("./guards/mcp-enabled.guard");
describe('OAuthRegisterController', () => {
    it('is guarded by McpEnabledGuard at class level', () => {
        expect(Reflect.getMetadata(constants_1.GUARDS_METADATA, oauth_register_controller_1.OAuthRegisterController)).toEqual([mcp_enabled_guard_1.McpEnabledGuard]);
    });
    it('passes the body and the client IP to the service, and marks the response no-store', async () => {
        const register = jest.fn().mockResolvedValue({ client_id: 'aba_ci_x' });
        const c = new oauth_register_controller_1.OAuthRegisterController({ register });
        const headers = {};
        const res = { setHeader: (k, v) => (headers[k] = v) };
        const out = await c.register({ client_name: 'X' }, { headers: { 'x-real-ip': '203.0.113.9' }, ip: '198.51.100.4' }, res);
        expect(out).toEqual({ client_id: 'aba_ci_x' });
        expect(register).toHaveBeenCalledWith({ client_name: 'X' }, '198.51.100.4');
        expect(headers['Cache-Control']).toBe('no-store');
    });
    it('a 429 carries Retry-After', async () => {
        const { HttpException } = await Promise.resolve().then(() => require('@nestjs/common'));
        const register = jest.fn().mockRejectedValue(new HttpException({ error: 'slow_down' }, 429));
        const c = new oauth_register_controller_1.OAuthRegisterController({ register });
        const headers = {};
        const res = { setHeader: (k, v) => (headers[k] = v) };
        await expect(c.register({}, { headers: {}, ip: '1.1.1.1' }, res)).rejects.toBeInstanceOf(HttpException);
        expect(headers['Retry-After']).toBe('3600');
    });
});
describe('clientIp', () => {
    it('prefers req.ip (trust proxy: the nginx-appended address, not spoofable) over X-Real-IP', () => {
        expect((0, oauth_register_controller_1.clientIp)({ headers: { 'x-real-ip': '203.0.113.9' }, ip: '198.51.100.4' })).toBe('198.51.100.4');
    });
    it('falls back to X-Real-IP only when req.ip is empty', () => {
        expect((0, oauth_register_controller_1.clientIp)({ headers: { 'x-real-ip': ' 203.0.113.9 ' }, ip: '' })).toBe('203.0.113.9');
        expect((0, oauth_register_controller_1.clientIp)({ headers: { 'x-real-ip': ['203.0.113.1', '203.0.113.2'] } })).toBe('203.0.113.1');
    });
    it('no IP at all is one shared "unknown" bucket (still limited)', () => {
        expect((0, oauth_register_controller_1.clientIp)({ headers: {} })).toBe('unknown');
        expect((0, oauth_register_controller_1.clientIp)({ headers: { 'x-real-ip': '' }, ip: '' })).toBe('unknown');
    });
});
//# sourceMappingURL=oauth-register.controller.spec.js.map