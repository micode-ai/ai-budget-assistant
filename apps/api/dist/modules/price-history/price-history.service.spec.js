"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const price_history_service_1 = require("./price-history.service");
const receipt_check_util_1 = require("./receipt-check.util");
describe('PriceHistoryService', () => {
    describe('resolveMajorityCurrency', () => {
        it('returns the currency with most rows', () => {
            const svc = new price_history_service_1.PriceHistoryService(null, null);
            const result = svc.resolveMajorityCurrency([
                { currency: 'PLN' }, { currency: 'PLN' }, { currency: 'EUR' },
            ]);
            expect(result).toBe('PLN');
        });
        it('breaks ties alphabetically', () => {
            const svc = new price_history_service_1.PriceHistoryService(null, null);
            const result = svc.resolveMajorityCurrency([
                { currency: 'EUR' }, { currency: 'PLN' },
            ]);
            expect(result).toBe('EUR');
        });
    });
    describe('computeInflationIndex', () => {
        const makeSvc = () => new price_history_service_1.PriceHistoryService(null, null);
        it('returns null when fewer than 3 qualifying products', () => {
            const svc = makeSvc();
            const result = svc.computeInflationIndex([], '6m');
            expect(result.inflationIndex).toBeNull();
        });
        it('computes weighted index correctly', () => {
            const svc = makeSvc();
            const now = new Date('2026-07-02');
            const rows = [
                { resolvedName: 'Mleko', date: new Date('2026-02-05'), unitPrice: 3.0, merchant: 'Biedronka', currency: 'PLN' },
                { resolvedName: 'Mleko', date: new Date('2026-07-01'), unitPrice: 6.0, merchant: 'Biedronka', currency: 'PLN' },
                { resolvedName: 'Chleb', date: new Date('2026-03-10'), unitPrice: 4.0, merchant: 'Lidl', currency: 'PLN' },
                { resolvedName: 'Chleb', date: new Date('2026-07-01'), unitPrice: 8.0, merchant: 'Lidl', currency: 'PLN' },
                { resolvedName: 'Maslo', date: new Date('2026-04-15'), unitPrice: 7.0, merchant: 'Kaufland', currency: 'PLN' },
                { resolvedName: 'Maslo', date: new Date('2026-07-01'), unitPrice: 14.0, merchant: 'Kaufland', currency: 'PLN' },
            ];
            const result = svc.computeInflationIndex(rows, '6m', now);
            expect(result.inflationIndex).toBeCloseTo(100, 0);
            expect(result.productCount).toBe(3);
        });
        it('excludes products without data in both periods', () => {
            const svc = makeSvc();
            const now = new Date('2026-07-02');
            const rows = [
                { resolvedName: 'Mleko', date: new Date('2026-02-05'), unitPrice: 3.0, merchant: 'B', currency: 'PLN' },
                { resolvedName: 'Mleko', date: new Date('2026-07-01'), unitPrice: 6.0, merchant: 'B', currency: 'PLN' },
                { resolvedName: 'Chleb', date: new Date('2026-03-10'), unitPrice: 4.0, merchant: 'L', currency: 'PLN' },
                { resolvedName: 'Chleb', date: new Date('2026-07-01'), unitPrice: 8.0, merchant: 'L', currency: 'PLN' },
                { resolvedName: 'Maslo', date: new Date('2026-06-01'), unitPrice: 7.0, merchant: 'K', currency: 'PLN' },
            ];
            const result = svc.computeInflationIndex(rows, '6m', now);
            expect(result.inflationIndex).toBeNull();
            expect(result.productCount).toBe(2);
        });
    });
    describe('getProductDetail', () => {
        const makeSvc = (rows) => {
            const svc = new price_history_service_1.PriceHistoryService(null, null);
            svc.fetchRows = jest.fn().mockResolvedValue(rows);
            return svc;
        };
        it('throws when the account has no rows for the product', async () => {
            const svc = makeSvc([{ resolvedName: 'Other', date: new Date('2026-01-01'), unitPrice: 1, merchant: 'M', currency: 'PLN', rawName: 'Other', id: 'i1' }]);
            await expect(svc.getProductDetail('acc-1', 'Olive Oil')).rejects.toThrow('Not found');
        });
        it('includes a product bought only once — no base/current gate, unlike getPriceHistory', async () => {
            const svc = makeSvc([
                { id: 'i1', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-06-01'), unitPrice: 12.5, merchant: 'Biedronka', currency: 'PLN' },
            ]);
            const result = await svc.getProductDetail('acc-1', 'Olive Oil');
            expect(result.purchaseCount).toBe(1);
            expect(result.priceChangePct).toBe(0);
            expect(result.pricePoints).toEqual([{ itemId: 'i1', date: '2026-06-01', price: 12.5, merchant: 'Biedronka' }]);
        });
        it('sorts stores cheapest-first is left to the caller — service returns latest price per merchant', async () => {
            const svc = makeSvc([
                { id: 'i1', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-01-01'), unitPrice: 15, merchant: 'Kaufland', currency: 'PLN' },
                { id: 'i2', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-06-01'), unitPrice: 11, merchant: 'Lidl', currency: 'PLN' },
            ]);
            const result = await svc.getProductDetail('acc-1', 'Olive Oil');
            expect(result.stores).toEqual([
                { merchantName: 'Lidl', latestPrice: 11, latestDate: '2026-06-01' },
                { merchantName: 'Kaufland', latestPrice: 15, latestDate: '2026-01-01' },
            ]);
        });
        it('restricts to the product\'s own majority currency, not the account-wide one', async () => {
            const svc = makeSvc([
                { id: 'i1', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-01-01'), unitPrice: 15, merchant: 'Kaufland', currency: 'PLN' },
                { id: 'i2', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-02-01'), unitPrice: 16, merchant: 'Kaufland', currency: 'PLN' },
                { id: 'i3', resolvedName: 'Olive Oil', rawName: 'Olive Oil', date: new Date('2026-03-01'), unitPrice: 4, merchant: 'DutyFree', currency: 'EUR' },
            ]);
            const result = await svc.getProductDetail('acc-1', 'Olive Oil');
            expect(result.currency).toBe('PLN');
            expect(result.purchaseCount).toBe(2);
            expect(result.pricePoints.every((p) => p.merchant !== 'DutyFree')).toBe(true);
        });
    });
    describe('backfillWithAi query (ABA-315)', () => {
        const OLD = process.env.OPENAI_API_KEY;
        afterEach(() => {
            if (OLD === undefined)
                delete process.env.OPENAI_API_KEY;
            else
                process.env.OPENAI_API_KEY = OLD;
        });
        it('filters ExpenseItem.description with { not: "" } — { not: null } is invalid on the non-nullable String', async () => {
            process.env.OPENAI_API_KEY = 'sk-test';
            const findMany = jest.fn().mockResolvedValue([]);
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: { findMany },
            };
            const svc = new price_history_service_1.PriceHistoryService(prisma, null);
            const res = await svc.backfillWithAi('acc-1');
            expect(res).toEqual({ updatedCount: 0 });
            expect(findMany).toHaveBeenCalledTimes(1);
            const where = findMany.mock.calls[0][0].where;
            expect(where.description).toEqual({ not: '' });
        });
        it('still matches NULL canonical names when the account has aliases', async () => {
            process.env.OPENAI_API_KEY = 'sk-test';
            const findMany = jest.fn().mockResolvedValue([]);
            const prisma = {
                productAlias: {
                    findMany: jest.fn().mockResolvedValue([{ rawName: 'Mleko' }, { rawName: 'Piwo' }]),
                },
                expenseItem: { findMany },
            };
            const svc = new price_history_service_1.PriceHistoryService(prisma, null);
            await svc.backfillWithAi('acc-1');
            const where = findMany.mock.calls[0][0].where;
            expect(where.NOT).toBeUndefined();
            const nullBranch = where.OR.find((b) => Object.prototype.hasOwnProperty.call(b, 'canonicalName') && b.canonicalName === null);
            expect(nullBranch).toEqual({ canonicalName: null });
            const wordBranch = where.OR.find((b) => Array.isArray(b.AND));
            expect(wordBranch.AND).toEqual(expect.arrayContaining([{ canonicalName: { notIn: ['Mleko', 'Piwo'] } }]));
        });
        it('applies names by key, so an omitted entry cannot shift the rest', async () => {
            process.env.OPENAI_API_KEY = 'sk-test';
            const updateMany = jest.fn().mockResolvedValue({ count: 1 });
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        { id: 'i1', description: 'PIWO TYSKIE 0,5', canonicalName: null },
                        { id: 'i2', description: 'SERK DANI 4x130', canonicalName: null },
                        { id: 'i3', description: 'MALINA POL 200g', canonicalName: null },
                    ]),
                    updateMany,
                },
            };
            const svc = new price_history_service_1.PriceHistoryService(prisma, null);
            svc.openai = {
                chat: {
                    completions: {
                        create: jest.fn().mockResolvedValue({
                            choices: [{ message: { content: '{"1":"Piwo Tyskie","3":"Malina Polska"}' } }],
                        }),
                    },
                },
            };
            const warn = jest.spyOn(svc.logger, 'warn').mockImplementation(() => undefined);
            const res = await svc.backfillWithAi('acc-1');
            expect(res).toEqual({ updatedCount: 2 });
            expect(updateMany).toHaveBeenCalledTimes(2);
            const byName = new Map(updateMany.mock.calls.map((c) => [c[0].data.canonicalName, c[0].where.id.in]));
            expect(byName.get('Malina Polska')).toEqual(['i3']);
            expect(byName.get('Piwo Tyskie')).toEqual(['i1']);
            expect([...byName.values()].flat()).not.toContain('i2');
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('1 of 3'));
        });
        it('omits the alias guard entirely when the account has no aliases', async () => {
            process.env.OPENAI_API_KEY = 'sk-test';
            const findMany = jest.fn().mockResolvedValue([]);
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: { findMany },
            };
            const svc = new price_history_service_1.PriceHistoryService(prisma, null);
            await svc.backfillWithAi('acc-1');
            const where = findMany.mock.calls[0][0].where;
            expect(where.NOT).toBeUndefined();
            const wordBranch = where.OR.find((b) => Array.isArray(b.AND));
            expect(wordBranch.AND).toEqual([{ canonicalName: { not: { contains: ' ' } } }]);
        });
    });
    describe('getBasketComparison', () => {
        it('ranks stores by basket total', async () => {
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        { id: '1', canonicalName: 'Milk', unitPrice: 3, quantity: 1, totalPrice: 3, expense: { date: new Date('2026-07-01'), merchant: 'Biedronka', currencyCode: 'PLN' } },
                        { id: '2', canonicalName: 'Milk', unitPrice: 2.5, quantity: 1, totalPrice: 2.5, expense: { date: new Date('2026-07-01'), merchant: 'Lidl', currencyCode: 'PLN' } },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const res = await service.getBasketComparison('acc-1', [{ canonicalName: 'Milk', quantity: 1 }]);
            expect(res.stores[0].merchantName).toBe('Lidl');
            expect(res.stores.find((s) => s.isCheapest)?.merchantName).toBe('Lidl');
        });
        it('returns store coords + distance when an origin is given', async () => {
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        { id: '1', canonicalName: 'Milk', unitPrice: 2.5, quantity: 1, totalPrice: 2.5,
                            expense: { date: new Date('2026-07-01'), merchant: 'Lidl', currencyCode: 'PLN', locationLat: 52.23, locationLng: 21.01 } },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const res = await service.getBasketComparison('acc-1', [{ canonicalName: 'Milk', quantity: 1 }], { lat: 52.24, lng: 21.02 });
            expect(res.stores[0].lat).toBe(52.23);
            expect(res.stores[0].distanceKm).toBeGreaterThan(0);
            expect(res.stores[0].nearby).toBe(true);
        });
    });
    it('getProductTrends groups item rows into per-product price series', async () => {
        const prisma = {
            productAlias: { findMany: jest.fn().mockResolvedValue([]) },
            expenseItem: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'i1', canonicalName: 'Masło', unitPrice: 5.0, quantity: 1, totalPrice: 5.0,
                        expense: { date: new Date('2026-06-05'), merchant: 'Lidl', currencyCode: 'PLN', locationLat: null, locationLng: null } },
                    { id: 'i2', canonicalName: 'Masło', unitPrice: 5.9, quantity: 1, totalPrice: 5.9,
                        expense: { date: new Date('2026-07-10'), merchant: 'Lidl', currencyCode: 'PLN', locationLat: null, locationLng: null } },
                ]),
            },
        };
        const service = new price_history_service_1.PriceHistoryService(prisma, null);
        const trends = await service.getProductTrends('a1');
        expect(trends).toHaveLength(1);
        expect(trends[0].canonicalName).toBe('Masło');
        expect(trends[0].points.map((p) => p.price)).toEqual([5.0, 5.9]);
        expect(trends[0].currentBestPrice).toBe(5.9);
        expect(trends[0].currency).toBe('PLN');
        expect(trends[0].latestMerchant).toBe('Lidl');
        expect(trends[0].purchaseDates).toHaveLength(2);
    });
    it('fetchRows (via getProductTrends) falls back to totalPrice when unitPrice is a stored 0 (perUnitPrice, Fix 3a)', async () => {
        const prisma = {
            productAlias: { findMany: jest.fn().mockResolvedValue([]) },
            expenseItem: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'i1', canonicalName: 'Chleb', unitPrice: 0, quantity: 1, totalPrice: 7.0,
                        expense: { date: new Date('2026-06-05'), merchant: 'Lidl', currencyCode: 'PLN', locationLat: null, locationLng: null } },
                ]),
            },
        };
        const service = new price_history_service_1.PriceHistoryService(prisma, null);
        const trends = await service.getProductTrends('a1');
        expect(trends).toHaveLength(1);
        expect(trends[0].points.map((p) => p.price)).toEqual([7.0]);
    });
    describe('getProductTrendsFor', () => {
        it('queries only the requested products, merchant and window, and returns per-unit series', async () => {
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        {
                            id: 'i1',
                            canonicalName: 'Kawa',
                            unitPrice: 20,
                            quantity: 1,
                            totalPrice: 20,
                            size: null,
                            expense: { date: new Date('2026-07-01'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                        {
                            id: 'i2',
                            canonicalName: 'Kawa',
                            unitPrice: 44,
                            quantity: 2,
                            totalPrice: 44,
                            size: null,
                            expense: { date: new Date('2026-07-08'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                        {
                            id: 'i3',
                            canonicalName: 'Kawa',
                            unitPrice: 99,
                            quantity: 1,
                            totalPrice: 99,
                            size: null,
                            expense: { date: new Date('2026-07-05'), merchant: 'Lidl', currencyCode: 'PLN' },
                        },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const since = new Date('2026-05-01');
            const out = await service.getProductTrendsFor('acc-1', ['Kawa'], 'biedronka', since, 'PLN');
            const where = prisma.expenseItem.findMany.mock.calls[0][0].where;
            expect(where.canonicalName.in).toEqual(['Kawa']);
            expect(where.expense.date.gte).toBe(since);
            expect(where.expense.accountId).toBe('acc-1');
            expect(out).toHaveLength(1);
            expect(out[0].currency).toBe('PLN');
            expect(out[0].points.map((p) => p.price)).toEqual([20, 22]);
        });
        it('excludes a row in a different currency from the one requested', async () => {
            const prisma = {
                productAlias: { findMany: jest.fn().mockResolvedValue([]) },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        {
                            id: 'i1',
                            canonicalName: 'Kawa',
                            unitPrice: 20,
                            quantity: 1,
                            totalPrice: 20,
                            size: null,
                            expense: { date: new Date('2026-07-01'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                        {
                            id: 'i2',
                            canonicalName: 'Kawa',
                            unitPrice: 5,
                            quantity: 1,
                            totalPrice: 5,
                            size: null,
                            expense: { date: new Date('2026-07-02'), merchant: 'Biedronka', currencyCode: 'EUR' },
                        },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const out = await service.getProductTrendsFor('acc-1', ['Kawa'], 'biedronka', new Date('2026-05-01'), 'PLN');
            expect(out).toHaveLength(1);
            expect(out[0].currency).toBe('PLN');
            expect(out[0].points.map((p) => p.price)).toEqual([20]);
        });
        it('excludes a product whose alias resolves to the ignored sentinel', async () => {
            const prisma = {
                productAlias: {
                    findMany: jest.fn().mockResolvedValue([{ rawName: 'Kawa', canonicalName: '__ignored__' }]),
                },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        {
                            id: 'i1',
                            canonicalName: 'Kawa',
                            unitPrice: 20,
                            quantity: 1,
                            totalPrice: 20,
                            size: null,
                            expense: { date: new Date('2026-07-01'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const out = await service.getProductTrendsFor('acc-1', ['Kawa'], 'biedronka', new Date('2026-05-01'), 'PLN');
            expect(out).toEqual([]);
        });
        it('returns an empty array when no product names are requested', async () => {
            const prisma = { expenseItem: { findMany: jest.fn() } };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            await expect(service.getProductTrendsFor('acc-1', [], 'biedronka', new Date(), 'PLN')).resolves.toEqual([]);
            expect(prisma.expenseItem.findMany).not.toHaveBeenCalled();
        });
        it('excludes the given expenseId via the where clause (Fix 1: the detector must not count the receipt it is checking as its own history)', async () => {
            const findMany = jest.fn().mockResolvedValue([]);
            const prisma = { productAlias: { findMany: jest.fn().mockResolvedValue([]) }, expenseItem: { findMany } };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            await service.getProductTrendsFor('acc-1', ['Kawa'], 'biedronka', new Date('2026-05-01'), 'PLN', 'exp-self');
            const where = findMany.mock.calls[0][0].where;
            expect(where.expenseId).toEqual({ not: 'exp-self' });
        });
        it('omits the expenseId filter entirely when no exclusion is given (the OCR scan-time call path)', async () => {
            const findMany = jest.fn().mockResolvedValue([]);
            const prisma = { productAlias: { findMany: jest.fn().mockResolvedValue([]) }, expenseItem: { findMany } };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            await service.getProductTrendsFor('acc-1', ['Kawa'], 'biedronka', new Date('2026-05-01'), 'PLN');
            const where = findMany.mock.calls[0][0].where;
            expect(where.expenseId).toBeUndefined();
        });
        it('emits the entry under the RAW name the caller requested even when it is aliased (Fix 2), so the receipt-check engine — which looks up by the receipt line\'s raw name — still matches it and produces a finding', async () => {
            const prisma = {
                productAlias: {
                    findMany: jest.fn().mockResolvedValue([{ rawName: 'KAWA MIELONA', canonicalName: 'Kawa' }]),
                },
                expenseItem: {
                    findMany: jest.fn().mockResolvedValue([
                        {
                            id: 'i1',
                            canonicalName: 'KAWA MIELONA',
                            unitPrice: 20,
                            quantity: 1,
                            totalPrice: 20,
                            size: null,
                            expense: { date: new Date('2026-07-01'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                        {
                            id: 'i2',
                            canonicalName: 'KAWA MIELONA',
                            unitPrice: 20,
                            quantity: 1,
                            totalPrice: 20,
                            size: null,
                            expense: { date: new Date('2026-07-08'), merchant: 'Biedronka', currencyCode: 'PLN' },
                        },
                    ]),
                },
            };
            const service = new price_history_service_1.PriceHistoryService(prisma, null);
            const out = await service.getProductTrendsFor('acc-1', ['KAWA MIELONA'], 'biedronka', new Date('2026-05-01'), 'PLN');
            expect(out).toHaveLength(1);
            expect(out[0].canonicalName).toBe('KAWA MIELONA');
            expect(out[0].points.map((p) => p.price)).toEqual([20, 20]);
            const result = (0, receipt_check_util_1.checkReceiptPrices)({
                lines: [{ canonicalName: 'KAWA MIELONA', unitPrice: 30, quantity: 1 }],
                history: out,
                merchant: 'Biedronka',
                currencyCode: 'PLN',
                now: new Date('2026-07-25T12:00:00Z'),
            });
            expect(result.findings).toHaveLength(1);
            expect(result.findings[0].baselineUnitPrice).toBe(20);
        });
    });
});
describe('buildCanonicalNamesFormat', () => {
    const { buildCanonicalNamesFormat } = require('./price-history.service');
    it('requires one string property per 1-based input number', () => {
        const f = buildCanonicalNamesFormat(3);
        expect(f.json_schema.strict).toBe(true);
        expect(f.json_schema.schema.required).toEqual(['1', '2', '3']);
        expect(Object.keys(f.json_schema.schema.properties)).toEqual(['1', '2', '3']);
        expect(f.json_schema.schema.additionalProperties).toBe(false);
    });
});
//# sourceMappingURL=price-history.service.spec.js.map