"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_info_util_1 = require("./client-info.util");
describe('parseClientInfo (ABA-813)', () => {
    it('accepts the native and web version shapes', () => {
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '1.42.0 (123)', 'x-app-platform': 'android' })).toEqual({
            appVersion: '1.42.0 (123)',
            appPlatform: 'android',
        });
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '1.42.0+abc1234', 'x-app-platform': 'WEB' })?.appPlatform).toBe('web');
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '1.42.0', 'x-app-platform': 'ios' })?.appVersion).toBe('1.42.0');
    });
    it('drops anything else instead of storing client input', () => {
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '<script>', 'x-app-platform': 'web' })).toBeNull();
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '1.42.0', 'x-app-platform': 'windows' })).toBeNull();
        expect((0, client_info_util_1.parseClientInfo)({ 'x-app-version': '1.42.0' })).toBeNull();
        expect((0, client_info_util_1.parseClientInfo)(undefined)).toBeNull();
    });
});
//# sourceMappingURL=client-info.util.spec.js.map