"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const group_guest_page_1 = require("./helpers/group-guest-page");
const group_guest_page_i18n_1 = require("./helpers/group-guest-page-i18n");
const model = (manualRate, currencyCode = 'EUR') => ({
    token: 'tok',
    lang: 'en',
    currencyCode: 'PLN',
    me: null,
    nextBefore: null,
    activity: [
        {
            kind: 'expense',
            id: 'e1',
            description: 'Dinner',
            amount: 135,
            original: { amount: 30, currencyCode, manualRate },
            date: '2026-10-09',
            paidByName: '<b>Ann</b>',
            addedByName: null,
            deleted: false,
            canDelete: false,
        },
    ],
});
describe('guest page manual-rate marker (ABA-654 M2)', () => {
    it('shows the tag only for a manual rate', () => {
        const s = (0, group_guest_page_i18n_1.getGroupGuestStrings)('en');
        expect((0, group_guest_page_1.renderGroupActivityPage)(model(true), s)).toContain('<span class="tag">manual rate</span>');
        expect((0, group_guest_page_1.renderGroupActivityPage)(model(false), s)).not.toContain('manual rate');
        expect((0, group_guest_page_1.renderGroupActivityPage)(model(undefined), s)).not.toContain('manual rate');
    });
    it('renders the tag in the page language and escapes other row content', () => {
        const html = (0, group_guest_page_1.renderGroupActivityPage)(model(true), (0, group_guest_page_i18n_1.getGroupGuestStrings)('pl'));
        expect(html).toContain('kurs ręczny');
        expect(html).not.toContain('<b>Ann</b>');
    });
    it('every guest-page language has the tag and the busy message', () => {
        for (const [lang, dict] of Object.entries(group_guest_page_i18n_1.GROUP_GUEST_TRANSLATIONS)) {
            expect(typeof dict.manualRateTag).toBe('string');
            expect(dict.manualRateTag.length).toBeGreaterThan(0);
            expect(dict.msgBusy.length).toBeGreaterThan(0);
            if (lang !== 'en')
                expect(dict.manualRateTag).not.toBe(group_guest_page_i18n_1.GROUP_GUEST_TRANSLATIONS.en.manualRateTag);
        }
        expect(Object.keys(group_guest_page_i18n_1.GROUP_GUEST_TRANSLATIONS)).toHaveLength(11);
    });
});
//# sourceMappingURL=group-guest-page-fx.spec.js.map