"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const price_history_service_1 = require("../../../price-history/price-history.service");
const real_salary_util_1 = require("../real-salary.util");
jest.mock('openai', () => ({ __esModule: true, default: jest.fn().mockImplementation(() => ({})) }));
const NOW = new Date();
const monthsAgo = (n) => new Date(NOW.getFullYear(), NOW.getMonth() - n, 15);
function item(id, name, price, date) {
    return {
        id, canonicalName: name, unitPrice: price, quantity: 1, totalPrice: price,
        expense: { date, merchant: 'Corner Shop', currencyCode: 'PLN', locationLat: null, locationLng: null },
    };
}
function rows() {
    const out = [];
    for (let p = 0; p < 11; p++) {
        for (const m of [9, 8, 7])
            out.push(item(`p${p}-${m}`, `Product ${p}`, 10, monthsAgo(m)));
        for (const m of [3, 2, 1])
            out.push(item(`p${p}-${m}`, `Product ${p}`, 10.2, monthsAgo(m)));
    }
    out.push(item('c-9', 'Coffee beans', 12, monthsAgo(9)));
    out.push(item('c-8', 'Coffee beans', 12, monthsAgo(8)));
    out.push(item('c-2', 'Coffee beans', 37.35, monthsAgo(2)));
    out.push(item('c-1', 'Coffee beans', 37.35, monthsAgo(1)));
    return out;
}
async function receiptIndex() {
    const prisma = {
        expenseItem: { findMany: jest.fn().mockResolvedValue(rows()) },
        productAlias: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const cache = { get: jest.fn().mockResolvedValue(null), set: jest.fn() };
    return new price_history_service_1.PriceHistoryService(prisma, cache).getPriceHistory('acc', '12m');
}
describe('ABA-618 — receipt CP01 rate against official food inflation', () => {
    const official = { TOTAL: 3.5, CP01: 4.2 };
    it('one pack-size break drives the 12-product receipt index to a ~35 % annual rate', async () => {
        const r = await receiptIndex();
        expect(r.productCount).toBe(12);
        expect(r.inflationIndex).toBe(16.2);
        expect((0, real_salary_util_1.annualiseHalfYearPct)(r.inflationIndex)).toBeCloseTo(35.0, 1);
        const others = r.products.filter((p) => p.canonicalName !== 'Coffee beans');
        expect(others.every((p) => p.priceChangePct === 2)).toBe(true);
    });
    it('prices CP01 from the official rate when the receipt rate is implausibly far from it', async () => {
        const r = await receiptIndex();
        const res = (0, real_salary_util_1.computePersonalInflation)({
            spend: [{ division: 'CP01', amount: 1000 }, { division: 'CP04', amount: 1000 }],
            officialRates: official,
            receiptIndexPct: (0, real_salary_util_1.annualiseHalfYearPct)(r.inflationIndex),
            receiptProductCount: r.productCount,
        });
        expect(res.breakdown.find((b) => b.division === 'CP01')).toEqual({ division: 'CP01', weight: 0.5, ratePct: 4.2, source: 'official' });
        expect(res.inflationPct).toBe(3.9);
    });
    it(`keeps a receipt rate within ${real_salary_util_1.RECEIPT_MAX_GAP_PP} pp of the official food rate`, () => {
        const res = (0, real_salary_util_1.computePersonalInflation)({
            spend: [{ division: 'CP01', amount: 1000 }],
            officialRates: official, receiptIndexPct: 4.2 + real_salary_util_1.RECEIPT_MAX_GAP_PP, receiptProductCount: 12,
        });
        expect(res.breakdown[0].source).toBe('receipts');
    });
    it('compares against the TOTAL rate when the country has no CP01 cell', () => {
        const res = (0, real_salary_util_1.computePersonalInflation)({
            spend: [{ division: 'CP01', amount: 1000 }],
            officialRates: { TOTAL: 3.5 }, receiptIndexPct: 3.5 - real_salary_util_1.RECEIPT_MAX_GAP_PP - 0.1, receiptProductCount: 12,
        });
        expect(res.breakdown[0]).toMatchObject({ source: 'official', ratePct: 3.5 });
    });
    it('with no official data an implausible receipt rate is not an answer at all', () => {
        expect((0, real_salary_util_1.computePersonalInflation)({
            spend: [{ division: 'CP01', amount: 1000 }],
            officialRates: {}, receiptIndexPct: 35.1, receiptProductCount: 12,
        })).toBeNull();
        expect((0, real_salary_util_1.computePersonalInflation)({
            spend: [{ division: 'CP01', amount: 1000 }],
            officialRates: {}, receiptIndexPct: 12, receiptProductCount: 12,
        }).breakdown[0].source).toBe('receipts');
    });
});
//# sourceMappingURL=receipt-index-guard.spec.js.map