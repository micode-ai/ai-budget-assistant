"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const email_unsubscribe_1 = require("./email-unsubscribe");
const support_email_i18n_1 = require("../support/support-email-i18n");
const mail_unsubscribe_controller_1 = require("./mail-unsubscribe.controller");
const onboarding_email_i18n_1 = require("./onboarding-email-i18n");
const SECRET = 'test-secret';
describe('unsubscribe token', () => {
    it('verifies its own token and rejects a token for another user or a forged one', () => {
        const t = (0, email_unsubscribe_1.signUnsubscribeToken)('u1', SECRET);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u1', t, SECRET)).toBe(true);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u2', t, SECRET)).toBe(false);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u1', t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A'), SECRET)).toBe(false);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u1', 'short', SECRET)).toBe(false);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u1', t, '')).toBe(false);
    });
    it('builds an absolute link under the API prefix', () => {
        const url = (0, email_unsubscribe_1.buildUnsubscribeUrl)('https://api.example.com/', 'u1', SECRET);
        expect(url.startsWith('https://api.example.com/api/v1/mail/unsubscribe?u=u1&t=')).toBe(true);
    });
});
describe('MailUnsubscribeController', () => {
    function make(updatedCount = 1) {
        const prisma = {
            user: {
                updateMany: jest.fn().mockResolvedValue({ count: updatedCount }),
                findUnique: jest.fn().mockResolvedValue({ language: 'pl' }),
            },
        };
        const config = { get: jest.fn().mockReturnValue(SECRET) };
        return { ctrl: new mail_unsubscribe_controller_1.MailUnsubscribeController(prisma, config), prisma };
    }
    it('turns the flag off for a valid link and answers in the user language', async () => {
        const { ctrl, prisma } = make();
        const html = await ctrl.unsubscribeLink('u1', (0, email_unsubscribe_1.signUnsubscribeToken)('u1', SECRET));
        expect(prisma.user.updateMany).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { onboardingEmailsEnabled: false } });
        expect(html).toContain((0, onboarding_email_i18n_1.onboardingEmailCopy)('pl').unsubscribedTitle);
    });
    it('changes nothing for a bad token but answers the same way', async () => {
        const { ctrl, prisma } = make();
        const html = await ctrl.unsubscribeLink('u1', 'forged');
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
        expect(html).toContain((0, onboarding_email_i18n_1.onboardingEmailCopy)('en').unsubscribedTitle.replace("'", '&#39;'));
    });
    it('supports RFC 8058 one-click POST', async () => {
        const { ctrl, prisma } = make();
        await expect(ctrl.oneClick('u1', (0, email_unsubscribe_1.signUnsubscribeToken)('u1', SECRET))).resolves.toEqual({ ok: true });
        expect(prisma.user.updateMany).toHaveBeenCalled();
    });
});
describe('onboardingEmailCopy', () => {
    it('covers every app language with distinct copy', () => {
        expect(onboarding_email_i18n_1.ONBOARDING_EMAIL_LANGS.sort()).toEqual(['be', 'br', 'de', 'en', 'es', 'fr', 'nl', 'pl', 'pt', 'ru', 'ua']);
        for (const l of onboarding_email_i18n_1.ONBOARDING_EMAIL_LANGS) {
            if (l !== 'en')
                expect((0, onboarding_email_i18n_1.onboardingEmailCopy)(l).intro).not.toBe((0, onboarding_email_i18n_1.onboardingEmailCopy)('en').intro);
        }
    });
    it('falls back to English for unknown and prototype-key languages', () => {
        for (const l of ['xx', '', null, undefined, 'constructor', '__proto__']) {
            expect((0, onboarding_email_i18n_1.onboardingEmailCopy)(l)).toBe((0, onboarding_email_i18n_1.onboardingEmailCopy)('en'));
        }
    });
});
describe('support unsubscribe (purpose-scoped)', () => {
    it('a support token cannot verify as onboarding and vice versa', () => {
        const sup = (0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET);
        const onb = (0, email_unsubscribe_1.signUnsubscribeToken)('u1', SECRET);
        expect(sup).not.toBe(onb);
        expect((0, email_unsubscribe_1.verifySupportUnsubscribeToken)('u1', sup, SECRET)).toBe(true);
        expect((0, email_unsubscribe_1.verifyUnsubscribeToken)('u1', sup, SECRET)).toBe(false);
        expect((0, email_unsubscribe_1.verifySupportUnsubscribeToken)('u1', onb, SECRET)).toBe(false);
        expect((0, email_unsubscribe_1.verifySupportUnsubscribeToken)('u2', sup, SECRET)).toBe(false);
    });
    it('builds a link to the support endpoint', () => {
        expect((0, email_unsubscribe_1.buildSupportUnsubscribeUrl)('https://api.example.com/', 'u1', SECRET)).toBe(`https://api.example.com/api/v1/mail/unsubscribe/support?u=u1&t=${(0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET)}`);
    });
    function make() {
        const prisma = {
            user: { updateMany: jest.fn(), findUnique: jest.fn().mockResolvedValue({ language: 'de' }) },
            supportThread: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        };
        const config = { get: jest.fn().mockReturnValue(SECRET) };
        return { ctrl: new mail_unsubscribe_controller_1.MailUnsubscribeController(prisma, config), prisma };
    }
    it('GET with a support token turns emailEnabled off, touches no onboarding flag', async () => {
        const { ctrl, prisma } = make();
        const html = await ctrl.supportUnsubscribeLink('u1', (0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET));
        expect(prisma.supportThread.updateMany).toHaveBeenCalledWith({ where: { userId: 'u1' }, data: { emailEnabled: false } });
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
        expect(html).toContain((0, support_email_i18n_1.supportEmailCopy)('de').unsubscribedTitle);
    });
    it('POST one-click works the same', async () => {
        const { ctrl, prisma } = make();
        await expect(ctrl.supportOneClick('u1', (0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET))).resolves.toEqual({ ok: true });
        expect(prisma.supportThread.updateMany).toHaveBeenCalled();
    });
    it('an onboarding token does nothing on the support endpoint, same answer', async () => {
        const { ctrl, prisma } = make();
        const html = await ctrl.supportUnsubscribeLink('u1', (0, email_unsubscribe_1.signUnsubscribeToken)('u1', SECRET));
        expect(prisma.supportThread.updateMany).not.toHaveBeenCalled();
        expect(html).toContain('<h1');
    });
    it('a support token does nothing on the onboarding endpoint', async () => {
        const { ctrl, prisma } = make();
        await ctrl.unsubscribeLink('u1', (0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET));
        await ctrl.oneClick('u1', (0, email_unsubscribe_1.signSupportUnsubscribeToken)('u1', SECRET));
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
        expect(prisma.supportThread.updateMany).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=mail-unsubscribe.spec.js.map