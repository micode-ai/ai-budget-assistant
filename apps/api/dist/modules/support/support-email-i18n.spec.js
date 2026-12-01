"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const support_email_i18n_1 = require("./support-email-i18n");
describe('support e-mail copy', () => {
    it('covers all 11 app locales with every field filled', () => {
        expect([...support_email_i18n_1.SUPPORT_EMAIL_LANGS].sort()).toEqual(['be', 'br', 'de', 'en', 'es', 'fr', 'nl', 'pl', 'pt', 'ru', 'ua']);
        for (const l of support_email_i18n_1.SUPPORT_EMAIL_LANGS) {
            const c = (0, support_email_i18n_1.supportEmailCopy)(l);
            for (const k of ['subject', 'heading', 'intro', 'original', 'cta', 'footer', 'unsubscribe', 'unsubscribedTitle', 'unsubscribedBody']) {
                expect(c[k].length).toBeGreaterThan(2);
            }
            expect(c.greeting('Ann')).toContain('Ann');
        }
    });
    it('falls back to English, including for inherited property names', () => {
        expect((0, support_email_i18n_1.supportEmailCopy)('xx').subject).toBe('Reply from the developer');
        expect((0, support_email_i18n_1.supportEmailCopy)(null).subject).toBe('Reply from the developer');
        expect((0, support_email_i18n_1.supportEmailCopy)('constructor').subject).toBe('Reply from the developer');
    });
});
//# sourceMappingURL=support-email-i18n.spec.js.map