"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const bot_receipt_price_check_1 = require("./bot-receipt-price-check");
const i18n_1 = require("../modules/telegram/helpers/i18n");
const i18n_2 = require("../modules/whatsapp/helpers/i18n");
const i18n_3 = require("../modules/slack/helpers/i18n");
const findings = (n) => Array.from({ length: n }, () => ({ canonicalName: 'Kawa', overpaidAmount: 4, currencyCode: 'PLN' }));
describe.each([
    ['telegram', i18n_1.t],
    ['whatsapp', i18n_2.t],
    ['slack', i18n_3.t],
])('buildPriceCheckLine (%s dictionary)', (_name, translate) => {
    it('reports count and total when the scan returned findings', () => {
        const line = (0, bot_receipt_price_check_1.buildPriceCheckLine)({
            priceFindings: [
                { canonicalName: 'Kawa', overpaidAmount: 4, currencyCode: 'PLN' },
                { canonicalName: 'Mleko', overpaidAmount: 2, currencyCode: 'PLN' },
            ],
        }, translate, 'en');
        expect(line).toContain('2');
        expect(line).toContain('6');
    });
    it('returns an empty string when there are no findings', () => {
        expect((0, bot_receipt_price_check_1.buildPriceCheckLine)({ priceFindings: [] }, translate, 'en')).toBe('');
        expect((0, bot_receipt_price_check_1.buildPriceCheckLine)({}, translate, 'en')).toBe('');
    });
    it.each([1, 2, 5])('keeps the count away from any agreeing noun (ru, count=%i)', (n) => {
        const line = (0, bot_receipt_price_check_1.buildPriceCheckLine)({ priceFindings: findings(n) }, translate, 'ru');
        expect(line).toMatch(new RegExp(`${n}\\s*(,|\\.|$)`));
        expect(line).not.toMatch(new RegExp(`${n}\\s+\\p{L}`, 'u'));
    });
});
//# sourceMappingURL=bot-receipt-price-check.spec.js.map