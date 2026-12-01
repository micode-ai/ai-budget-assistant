"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shared_messages_1 = require("./shared-messages");
const LANGS = ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br'];
describe('sharedMessages — the group command keys (ABA-658)', () => {
    const groupKeys = Object.keys(shared_messages_1.sharedMessages).filter((k) => k.startsWith('group'));
    it('has the keys the bot group flow uses', () => {
        expect(groupKeys.sort()).toEqual([
            'groupAdded',
            'groupCancelled',
            'groupConfirmCard',
            'groupCurrencyUnsupported',
            'groupExpenseDefault',
            'groupExpired',
            'groupFxUnavailable',
            'groupNone',
            'groupNotAvailable',
            'groupOpenInApp',
            'groupPick',
            'groupPickButton',
            'groupPrivateOnly',
            'groupRateLimited',
            'groupUsage',
        ].sort());
    });
    it.each(groupKeys)('%s is translated into every language with the same placeholders', (key) => {
        const entry = shared_messages_1.sharedMessages[key];
        const placeholders = (s) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
        for (const lang of LANGS) {
            expect(entry[lang]?.trim()).toBeTruthy();
            expect(placeholders(entry[lang])).toBe(placeholders(entry.en));
        }
    });
    it('keeps the picker button within WhatsApp\'s 20-character limit', () => {
        for (const lang of LANGS)
            expect([...shared_messages_1.sharedMessages.groupPickButton[lang]].length).toBeLessThanOrEqual(20);
    });
    it('renders markdown for WhatsApp/Slack without leftover HTML tags', () => {
        const t = (0, shared_messages_1.createBotT)(shared_messages_1.sharedMessages, { markup: 'markdown' });
        for (const key of groupKeys) {
            for (const lang of LANGS)
                expect(t(key, lang, { command: 'group', group: 'G', amount: '1', description: 'd', count: '2', currency: 'X' })).not.toMatch(/<\/?(b|code)>/);
        }
    });
});
describe('createBotT replacement values (ABA-658)', () => {
    it('does not interpret $-patterns in user values', () => {
        const t = (0, shared_messages_1.createBotT)({ k: { en: 'Hi {{name}}!' } }, { markup: 'html' });
        for (const v of ['$&', "$'", '$`', '$$', '$1'])
            expect(t('k', 'en', { name: v })).toBe(`Hi ${v}!`);
    });
});
describe('sharedMessages — long receipt in several photos', () => {
    const keys = [
        'receiptContinuationQuestion',
        'receiptContinuationYes',
        'receiptContinuationNo',
        'receiptPartsReading',
        'receiptPartsFull',
        'receiptPartTooLarge',
        'receiptBusy',
    ];
    it.each(keys)('%s is translated into every language with the same placeholders', (key) => {
        const entry = shared_messages_1.sharedMessages[key];
        const placeholders = (s) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
        for (const lang of LANGS) {
            expect(entry[lang]?.trim()).toBeTruthy();
            expect(placeholders(entry[lang])).toBe(placeholders(entry.en));
        }
    });
    it("keeps both answer buttons within WhatsApp's 20-character limit", () => {
        for (const key of ['receiptContinuationYes', 'receiptContinuationNo']) {
            for (const lang of LANGS)
                expect([...shared_messages_1.sharedMessages[key][lang]].length).toBeLessThanOrEqual(20);
        }
    });
});
describe('createBotT — external language tags', () => {
    const t = (0, shared_messages_1.createBotT)(shared_messages_1.sharedMessages, { markup: 'html' });
    it('resolves pt-br / pt to Brazilian and pt-PT to European', () => {
        expect(t('receiptBusy', 'pt-br')).toBe(t('receiptBusy', 'br'));
        expect(t('receiptBusy', 'pt')).toBe(shared_messages_1.sharedMessages.receiptBusy.pt);
        expect(t('receiptBusy', 'pt-PT')).toBe(shared_messages_1.sharedMessages.receiptBusy.pt);
        expect(t('receiptBusy', 'constructor')).toBe(shared_messages_1.sharedMessages.receiptBusy.en);
        expect(t('receiptBusy', 'xx')).toBe(t('receiptBusy', 'en'));
    });
});
describe('sharedMessages — "Add to fuel log" (ABA-830)', () => {
    const keys = Object.keys(shared_messages_1.sharedMessages).filter((k) => k.startsWith('fuelLog'));
    it('has the keys the bot fuel-log flow uses', () => {
        expect(keys.sort()).toEqual([
            'fuelLogAskOdometer',
            'fuelLogButton',
            'fuelLogButtonShort',
            'fuelLogExpired',
            'fuelLogFailed',
            'fuelLogInvalidOdometer',
            'fuelLogOffer',
            'fuelLogSaved',
            'fuelLogSkip',
            'fuelLogSkipped',
        ].sort());
    });
    it.each(keys)('%s is translated into every language with the same placeholders', (key) => {
        const entry = shared_messages_1.sharedMessages[key];
        const placeholders = (s) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
        for (const lang of LANGS) {
            expect(entry[lang]?.trim()).toBeTruthy();
            expect(placeholders(entry[lang])).toBe(placeholders(entry.en));
        }
    });
    it("keeps the WhatsApp buttons within the 20-character limit", () => {
        for (const key of ['fuelLogButtonShort', 'fuelLogSkip']) {
            for (const lang of LANGS)
                expect(shared_messages_1.sharedMessages[key][lang].length).toBeLessThanOrEqual(20);
        }
    });
    it('puts no markup around the user-typed vehicle name', () => {
        for (const key of keys)
            for (const lang of LANGS)
                expect(shared_messages_1.sharedMessages[key][lang]).not.toMatch(/<\/?(b|code)>/);
    });
});
//# sourceMappingURL=shared-messages.spec.js.map