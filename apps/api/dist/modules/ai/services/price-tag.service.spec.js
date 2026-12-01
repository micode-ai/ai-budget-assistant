"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const price_tag_service_1 = require("./price-tag.service");
describe('normalizePriceTag', () => {
    it('keeps a well-formed promo reading', () => {
        expect((0, price_tag_service_1.normalizePriceTag)({
            productName: '  Mleko   UHT 3,2% ',
            price: 3.49,
            currencyCode: 'pln',
            size: '1 l',
            unitPriceText: '3,49 zł/l',
            regularPrice: '4,29',
            promoUntil: '05.10',
            requiresLoyaltyCard: true,
        })).toEqual({
            productName: 'Mleko UHT 3,2%',
            price: 3.49,
            currencyCode: 'PLN',
            size: '1 l',
            unitPriceText: '3,49 zł/l',
            regularPrice: 4.29,
            promoUntil: '05.10',
            requiresLoyaltyCard: true,
        });
    });
    it('accepts a comma-decimal price string', () => {
        expect((0, price_tag_service_1.normalizePriceTag)({ price: '12,99' }).price).toBe(12.99);
    });
    it('drops a regular price that is not higher than the current one', () => {
        expect((0, price_tag_service_1.normalizePriceTag)({ price: 5, regularPrice: 5 }).regularPrice).toBeNull();
        expect((0, price_tag_service_1.normalizePriceTag)({ regularPrice: 9 }).regularPrice).toBeNull();
    });
    it('rejects absurd or missing values instead of guessing', () => {
        const r = (0, price_tag_service_1.normalizePriceTag)({ price: -1, currencyCode: 'złoty', productName: 42, requiresLoyaltyCard: 'yes' });
        expect(r.price).toBeNull();
        expect(r.currencyCode).toBeNull();
        expect(r.productName).toBeNull();
        expect(r.requiresLoyaltyCard).toBe(false);
    });
    it('returns an all-empty reading for a non-object', () => {
        expect((0, price_tag_service_1.normalizePriceTag)(null).productName).toBeNull();
        expect((0, price_tag_service_1.normalizePriceTag)('text').price).toBeNull();
    });
});
//# sourceMappingURL=price-tag.service.spec.js.map