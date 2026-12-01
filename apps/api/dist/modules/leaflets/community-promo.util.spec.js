"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const community_promo_util_1 = require("./community-promo.util");
const row = (contributorKey, trusted = false, isAdmin = false) => ({ contributorKey, trusted, isAdmin });
describe('isPromoConfirmed', () => {
    it('3 contributors with 2 trusted → confirmed', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([row('a', true), row('b', true), row('c')], 3, 2)).toBe(true);
    });
    it('3 contributors with 1 trusted → not confirmed', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([row('a', true), row('b'), row('c')], 3, 2)).toBe(false);
    });
    it('1 admin row → confirmed', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([row('admin', true, true)], 3, 2)).toBe(true);
    });
    it('the same contributor twice counts once', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([row('a', true), row('a', true), row('b', true)], 3, 2)).toBe(false);
        expect((0, community_promo_util_1.isPromoConfirmed)([row('a', true), row('a', true), row('b', true), row('c')], 3, 2)).toBe(true);
    });
    it('a contributor counts as trusted when any of their rows is trusted', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([row('a'), row('a', true), row('b', true), row('c')], 3, 2)).toBe(true);
    });
    it('no rows → not confirmed', () => {
        expect((0, community_promo_util_1.isPromoConfirmed)([], 3, 2)).toBe(false);
    });
});
describe('promoKey', () => {
    const base = {
        chain: 'biedronka',
        canonicalName: 'Masło Łaciate 200g',
        promoPrice: 4.99,
        currencyCode: 'PLN',
        validFrom: '2026-11-10',
        validTo: '2026-11-16',
    };
    it('is stable across Date / string dates and number / string prices', () => {
        const fromDates = (0, community_promo_util_1.promoKey)({
            ...base,
            promoPrice: '4.990',
            validFrom: new Date('2026-11-10T00:00:00.000Z'),
            validTo: new Date('2026-11-16T00:00:00.000Z'),
        });
        expect(fromDates).toBe((0, community_promo_util_1.promoKey)(base));
    });
    it('differs when any part of the promo differs', () => {
        const k = (0, community_promo_util_1.promoKey)(base);
        expect((0, community_promo_util_1.promoKey)({ ...base, chain: 'lidl' })).not.toBe(k);
        expect((0, community_promo_util_1.promoKey)({ ...base, canonicalName: 'Masło 200g' })).not.toBe(k);
        expect((0, community_promo_util_1.promoKey)({ ...base, promoPrice: 5.49 })).not.toBe(k);
        expect((0, community_promo_util_1.promoKey)({ ...base, currencyCode: 'EUR' })).not.toBe(k);
        expect((0, community_promo_util_1.promoKey)({ ...base, validFrom: '2026-11-11' })).not.toBe(k);
        expect((0, community_promo_util_1.promoKey)({ ...base, validTo: '2026-11-17' })).not.toBe(k);
    });
    it('cannot be forged by moving a separator between fields', () => {
        expect((0, community_promo_util_1.promoKey)({ ...base, chain: 'a|b', canonicalName: 'c' })).not.toBe((0, community_promo_util_1.promoKey)({ ...base, chain: 'a', canonicalName: 'b|c' }));
    });
});
//# sourceMappingURL=community-promo.util.spec.js.map