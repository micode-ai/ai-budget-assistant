"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_connected_email_i18n_1 = require("./app-connected-email-i18n");
describe('appConnectedCopy', () => {
    it('falls back to English for unknown, empty and prototype-key languages', () => {
        const en = (0, app_connected_email_i18n_1.appConnectedCopy)('en');
        for (const lang of ['xx', '', null, undefined, 'constructor', 'toString', '__proto__', 'hasOwnProperty']) {
            expect((0, app_connected_email_i18n_1.appConnectedCopy)(lang)).toBe(en);
        }
    });
    it('returns the requested language when it exists', () => {
        expect((0, app_connected_email_i18n_1.appConnectedCopy)('nl')).not.toBe((0, app_connected_email_i18n_1.appConnectedCopy)('en'));
        expect((0, app_connected_email_i18n_1.appConnectedCopy)('pt')).not.toBe((0, app_connected_email_i18n_1.appConnectedCopy)('en'));
        expect((0, app_connected_email_i18n_1.appConnectedCopy)('br')).not.toBe((0, app_connected_email_i18n_1.appConnectedCopy)('en'));
        expect((0, app_connected_email_i18n_1.appConnectedCopy)('pt')).not.toBe((0, app_connected_email_i18n_1.appConnectedCopy)('br'));
    });
});
//# sourceMappingURL=app-connected-email-i18n.spec.js.map