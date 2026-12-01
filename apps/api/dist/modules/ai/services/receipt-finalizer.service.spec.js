"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_finalizer_service_1 = require("./receipt-finalizer.service");
const BASE_PARSED_RECEIPT = {
    merchantName: 'Test Store',
    merchantAddress: null,
    merchantStreet: null,
    merchantCity: null,
    merchantPostalCode: null,
    merchantCountry: null,
    date: '2026-01-15',
    time: '12:00',
    items: [{ description: 'Item', totalPrice: 10 }],
    subtotal: 10,
    discount: null,
    deposit: null,
    tax: 0,
    total: 10,
    currency: 'USD',
    paymentMethod: 'card',
    confidence: 0.9,
    suggestedCategory: undefined,
};
describe('ReceiptFinalizerService', () => {
    let service;
    let prisma;
    let geocodingMock;
    let priceHistoryMock;
    let categorySplitterMock;
    let merchantRulesMock;
    beforeEach(() => {
        prisma = {
            category: { findMany: jest.fn().mockResolvedValue([]) },
            user: { findUnique: jest.fn().mockResolvedValue({ aiModel: null, language: 'en', timezone: 'UTC' }) },
            account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
        };
        geocodingMock = {
            geocode: jest.fn().mockResolvedValue(null),
            geocodeStructured: jest.fn().mockResolvedValue(null),
        };
        priceHistoryMock = {
            getProductTrendsFor: jest.fn().mockResolvedValue([]),
        };
        categorySplitterMock = {
            classify: jest.fn().mockResolvedValue({ assignments: new Map(), proposals: [] }),
        };
        merchantRulesMock = {
            getRulesMap: jest.fn().mockResolvedValue(new Map()),
        };
        service = new receipt_finalizer_service_1.ReceiptFinalizerService(prisma, geocodingMock, priceHistoryMock, categorySplitterMock, merchantRulesMock);
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    });
    function runFinalize(overrides = {}, categories = []) {
        return service.finalizeReceipt({ ...BASE_PARSED_RECEIPT, ...overrides }, categories, 'acc-1', 'user-1');
    }
    it('leaves the expense uncategorized when the model says no category fits', async () => {
        const result = await runFinalize({ suggestedCategory: null });
        expect(result.categoryId).toBeNull();
        expect(result.categorySuggestion).toBeNull();
    });
    describe('merchant rules (learned category wins over the model guess)', () => {
        it('a merchant rule wins over the model\'s suggested category', async () => {
            merchantRulesMock.getRulesMap.mockResolvedValue(new Map([['zabka', 'cat-groceries']]));
            const categories = [
                { id: 'cat-groceries', name: 'Groceries' },
                { id: 'cat-transport', name: 'Transport' },
            ];
            const result = await runFinalize({ merchantName: ' Zabka ', suggestedCategory: 'Transport' }, categories);
            expect(result.categoryId).toBe('cat-groceries');
            expect(result.categorySuggestion).toBe('Transport');
        });
        it('a rule hit still applies when the model itself found no category', async () => {
            merchantRulesMock.getRulesMap.mockResolvedValue(new Map([['zabka', 'cat-groceries']]));
            const result = await runFinalize({ merchantName: 'Zabka', suggestedCategory: null }, [{ id: 'cat-groceries', name: 'Groceries' }]);
            expect(result.categoryId).toBe('cat-groceries');
        });
        it('no rule for the merchant falls back to the existing suggestedCategory match', async () => {
            merchantRulesMock.getRulesMap.mockResolvedValue(new Map([['some other store', 'cat-household']]));
            const categories = [{ id: 'cat-transport', name: 'Transport' }];
            const result = await runFinalize({ merchantName: 'Shell', suggestedCategory: 'Transport' }, categories);
            expect(result.categoryId).toBe('cat-transport');
        });
        it('no merchant name never looks up a rule and falls back to existing behavior', async () => {
            merchantRulesMock.getRulesMap.mockResolvedValue(new Map([['zabka', 'cat-groceries']]));
            const categories = [{ id: 'cat-transport', name: 'Transport' }];
            const result = await runFinalize({ merchantName: null, suggestedCategory: 'Transport' }, categories);
            expect(result.categoryId).toBe('cat-transport');
        });
        it('fetches the rules map once per finalizeReceipt call, not per line', async () => {
            await runFinalize({});
            expect(merchantRulesMock.getRulesMap).toHaveBeenCalledTimes(1);
            expect(merchantRulesMock.getRulesMap).toHaveBeenCalledWith('acc-1');
        });
    });
    describe('receipt location (geocoding)', () => {
        it('geocodes the STRUCTURED store address (not the noisy raw blob) and composes a clean display name', async () => {
            geocodingMock.geocodeStructured.mockResolvedValue({ lat: 53.889, lng: 17.715, displayName: 'Brusy, PL' });
            const result = await runFinalize({
                merchantAddress: 'ul. Wojska Polskiego 1, 89-632 Brusy, Jeronimo Martins Polska S.A., 62-025 Kostrzyn',
                merchantStreet: 'ul. Wojska Polskiego 1',
                merchantCity: 'Brusy',
                merchantPostalCode: '89-632',
                merchantCountry: 'Poland',
            });
            expect(geocodingMock.geocodeStructured).toHaveBeenCalledWith({
                street: 'ul. Wojska Polskiego 1',
                city: 'Brusy',
                postalCode: '89-632',
                country: 'Poland',
            });
            expect(geocodingMock.geocode).not.toHaveBeenCalled();
            expect(result.location).toEqual({
                lat: 53.889,
                lng: 17.715,
                name: 'ul. Wojska Polskiego 1, 89-632 Brusy',
            });
        });
        it('falls back to free-text geocoding when the receipt has no structured parts', async () => {
            geocodingMock.geocode.mockResolvedValue({ lat: 52.23, lng: 21.01, displayName: 'Warszawa' });
            const result = await runFinalize({ merchantAddress: 'ul. Marszałkowska 10, Warszawa' });
            expect(geocodingMock.geocodeStructured).not.toHaveBeenCalled();
            expect(geocodingMock.geocode).toHaveBeenCalledWith('ul. Marszałkowska 10, Warszawa');
            expect(result.location).toEqual({ lat: 52.23, lng: 21.01, name: 'ul. Marszałkowska 10, Warszawa' });
        });
        it('returns location: null when structured geocoding finds nothing and there is no free-text fallback', async () => {
            const result = await runFinalize({ merchantCity: 'Brusy', merchantPostalCode: '89-632' });
            expect(geocodingMock.geocodeStructured).toHaveBeenCalled();
            expect(geocodingMock.geocode).not.toHaveBeenCalled();
            expect(result.location).toBeNull();
        });
        it('skips geocoding entirely when the receipt has no address at all', async () => {
            const result = await runFinalize({});
            expect(geocodingMock.geocodeStructured).not.toHaveBeenCalled();
            expect(geocodingMock.geocode).not.toHaveBeenCalled();
            expect(result.location).toBeNull();
        });
    });
});
describe('ReceiptFinalizerService price check', () => {
    const makeService = (getProductTrendsFor) => {
        const service = Object.create(receipt_finalizer_service_1.ReceiptFinalizerService.prototype);
        service.priceHistory = { getProductTrendsFor };
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
        return service;
    };
    const receipt = {
        merchant: 'Biedronka',
        currencyCode: 'PLN',
        date: '2026-07-25',
        receiptItems: [{ description: 'KAWA', canonicalName: 'Kawa', quantity: 1, unitPrice: 30, totalPrice: 30 }],
    };
    it('returns findings when a line is above the usual price', async () => {
        const service = makeService(jest.fn().mockResolvedValue([
            {
                canonicalName: 'Kawa',
                currency: 'PLN',
                points: [
                    { date: '2026-07-01', price: 20 },
                    { date: '2026-07-08', price: 20 },
                ],
            },
        ]));
        const findings = await service.runPriceCheck('acc-1', 'user-1', receipt);
        expect(findings).toHaveLength(1);
        expect(findings[0].canonicalName).toBe('Kawa');
    });
    it('returns an empty array — not undefined — when there is no merchant', async () => {
        const service = makeService(jest.fn());
        const findings = await service.runPriceCheck('acc-1', 'user-1', { ...receipt, merchant: null });
        expect(findings).toEqual([]);
        expect(service.priceHistory.getProductTrendsFor).not.toHaveBeenCalled();
    });
    it('is fail-silent: a thrown query still yields an empty array', async () => {
        const service = makeService(jest.fn().mockRejectedValue(new Error('db down')));
        await expect(service.runPriceCheck('acc-1', 'user-1', receipt)).resolves.toEqual([]);
        expect(service.logger.warn).toHaveBeenCalled();
    });
    it('skips items without a canonical name', async () => {
        const service = makeService(jest.fn());
        const findings = await service.runPriceCheck('acc-1', 'user-1', {
            ...receipt,
            receiptItems: [{ description: 'COS', quantity: 1, unitPrice: 30, totalPrice: 30 }],
        });
        expect(findings).toEqual([]);
        expect(service.priceHistory.getProductTrendsFor).not.toHaveBeenCalled();
    });
});
describe('finalizeReceipt category splits', () => {
    let service;
    let prisma;
    let categorySplitterMock;
    const TWO_ITEM_RECEIPT = {
        ...BASE_PARSED_RECEIPT,
        items: [
            { description: 'Bread', totalPrice: 5 },
            { description: 'Shampoo', totalPrice: 5 },
        ],
        subtotal: 10,
        total: 10,
    };
    beforeEach(() => {
        prisma = {
            category: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'cat-groceries', name: 'Groceries' },
                    { id: 'cat-household', name: 'Household' },
                ]),
            },
            user: { findUnique: jest.fn().mockResolvedValue({ aiModel: null, language: 'en', timezone: 'UTC' }) },
            account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
            accountMember: { findFirst: jest.fn().mockResolvedValue(null) },
        };
        categorySplitterMock = { classify: jest.fn().mockResolvedValue({ assignments: new Map(), proposals: [] }) };
        const geocodingMock = {
            geocode: jest.fn().mockResolvedValue(null),
            geocodeStructured: jest.fn().mockResolvedValue(null),
        };
        const priceHistoryMock = { getProductTrendsFor: jest.fn().mockResolvedValue([]) };
        const merchantRulesMock = { getRulesMap: jest.fn().mockResolvedValue(new Map()) };
        service = new receipt_finalizer_service_1.ReceiptFinalizerService(prisma, geocodingMock, priceHistoryMock, categorySplitterMock, merchantRulesMock);
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    });
    function runFixture(overrides = {}) {
        return service.finalizeReceipt({ ...TWO_ITEM_RECEIPT, ...overrides }, [], 'acc-1', 'user-1');
    }
    it('selects parentId and passes the tree to the classifier', async () => {
        const cats = [
            { id: 'c-alc', name: 'Alkohol', parentId: null },
            { id: 'c-beer', name: 'Piwo', parentId: 'c-alc' },
        ];
        prisma.category.findMany.mockResolvedValue(cats);
        await runFixture();
        expect(prisma.category.findMany).toHaveBeenCalledWith(expect.objectContaining({ select: { id: true, name: true, parentId: true, systemKey: true, nameCustomized: true } }));
        expect(categorySplitterMock.classify).toHaveBeenCalledWith(expect.objectContaining({ categories: cats }));
    });
    it('always exposes categorySplits, even when classification finds nothing', async () => {
        const result = await runFixture();
        expect(categorySplitterMock.classify).toHaveBeenCalled();
        expect(result.categorySplits).toEqual([]);
    });
    it('never lets a classifier failure break the scan', async () => {
        categorySplitterMock.classify.mockRejectedValue(new Error('model unavailable'));
        const result = await runFixture();
        expect(result.categorySplits).toEqual([]);
        expect(result.merchant).toBe('Test Store');
        expect(result.amount).toBe(10);
        expect(result.currencyCode).toBe('USD');
        expect(result.receiptItems).toHaveLength(2);
    });
    it('skips classification for a fully encrypted (tier-2) account', async () => {
        prisma.account.findUnique.mockResolvedValue({ encryptionTier: 2 });
        const result = await runFixture();
        expect(result.categorySplits).toEqual([]);
        expect(categorySplitterMock.classify).not.toHaveBeenCalled();
    });
    it('folds an unlabeled line into the dominant category instead of refusing the split', async () => {
        categorySplitterMock.classify.mockResolvedValue({
            assignments: new Map([
                [0, 'cat-groceries'],
                [1, 'cat-household'],
            ]),
            proposals: [],
        });
        const result = await runFixture({
            items: [
                { description: 'Bread', totalPrice: 25 },
                { description: 'Shampoo', totalPrice: 25 },
                { description: '', totalPrice: 45 },
            ],
            subtotal: 100,
            total: 100,
        });
        expect(categorySplitterMock.classify).toHaveBeenCalledWith(expect.objectContaining({
            items: [
                expect.objectContaining({ index: 0, label: 'Bread' }),
                expect.objectContaining({ index: 1, label: 'Shampoo' }),
            ],
        }));
        expect(result.categorySplits).toEqual([
            { categoryId: 'cat-groceries', categoryName: 'Groceries', amount: 75, percentage: 75, itemIndexes: [0] },
            { categoryId: 'cat-household', categoryName: 'Household', amount: 25, percentage: 25, itemIndexes: [1] },
        ]);
    });
    describe('ReceiptFinalizerService.runCategorySplit with proposals', () => {
        const RECEIPT = {
            amount: 30,
            receiptItems: [
                { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 20 },
                { description: 'Płyn do naczyń', canonicalName: 'Płyn do naczyń', totalPrice: 10 },
            ],
        };
        beforeEach(() => {
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Food & Dining' }]);
        });
        it('emits a proposed group as categoryId null and keeps the total exact', async () => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food']]),
                proposals: [{ name: 'Chemia', itemIndexes: [1] }],
            });
            const { splits } = await service.runCategorySplit('a1', RECEIPT, 'u1');
            expect(splits).toHaveLength(2);
            const proposed = splits.find((s) => s.categoryId === null);
            expect(proposed.categoryName).toBe('Chemia');
            expect(proposed.amount).toBeCloseTo(10, 2);
            expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBeCloseTo(30, 2);
            expect(JSON.stringify(splits)).not.toContain('proposed:');
        });
        it('splits entirely across proposals when every line falls under one and none under an existing category', async () => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map(),
                proposals: [
                    { name: 'Pieczywo', itemIndexes: [0] },
                    { name: 'Chemia', itemIndexes: [1] },
                ],
            });
            const { splits } = await service.runCategorySplit('a1', RECEIPT, 'u1');
            expect(splits).toHaveLength(2);
            expect(splits.every((s) => s.categoryId === null)).toBe(true);
            expect(splits.map((s) => s.categoryName).sort()).toEqual(['Chemia', 'Pieczywo']);
            expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBeCloseTo(30, 2);
            expect(JSON.stringify(splits)).not.toContain('proposed:');
        });
        it('passes the account language to the classifier', async () => {
            prisma.user.findUnique.mockResolvedValue({ language: 'pl' });
            await service.runCategorySplit('a1', RECEIPT, 'u1');
            expect(categorySplitterMock.classify).toHaveBeenCalledWith(expect.objectContaining({ language: 'pl' }));
        });
        it('still refuses when everything lands in one category, and logs the reason', async () => {
            const log = jest.spyOn(service.logger, 'log').mockImplementation(() => undefined);
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food'], [1, 'c-food']]),
                proposals: [],
            });
            const { splits } = await service.runCategorySplit('a1', RECEIPT, 'u1');
            expect(splits).toEqual([]);
            expect(log).toHaveBeenCalledWith(expect.stringContaining('one_category'));
        });
        it('drops a proposed category that accounts for too little of the receipt', async () => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food']]),
                proposals: [{ name: 'Chemia', itemIndexes: [1] }],
            });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits, itemCategories } = await service.runCategorySplit('a1', {
                amount: 100,
                receiptItems: [
                    { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 98 },
                    { description: 'Mydło', canonicalName: 'Mydło', totalPrice: 2 },
                ],
            }, 'u1');
            expect(itemCategories).toEqual([{ index: 0, categoryId: 'c-food', categoryName: 'Groceries' }]);
            expect(splits).toEqual([]);
        });
        it('keeps a proposed category that accounts for a real share of the receipt', async () => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food']]),
                proposals: [{ name: 'Alkohol', itemIndexes: [1] }],
            });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits } = await service.runCategorySplit('a1', {
                amount: 100,
                receiptItems: [
                    { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 60 },
                    { description: 'Piwo', canonicalName: 'Piwo', totalPrice: 40 },
                ],
            }, 'u1');
            const proposed = splits.find((s) => s.categoryId === null);
            expect(proposed.categoryName).toBe('Alkohol');
            expect(proposed.amount).toBeCloseTo(40, 2);
        });
        it('keeps the category of every line when the arithmetic refuses the split', async () => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food'], [1, 'c-alc']]),
                proposals: [],
            });
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-food', name: 'Groceries' },
                { id: 'c-alc', name: 'Alcohol' },
            ]);
            const { splits, itemCategories } = await service.runCategorySplit('a1', {
                amount: 100,
                receiptItems: [
                    { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 20 },
                    { description: 'Piwo', canonicalName: 'Piwo', totalPrice: 10 },
                ],
            }, 'u1');
            expect(splits).toEqual([]);
            expect(itemCategories).toEqual([
                { index: 0, categoryId: 'c-food', categoryName: 'Groceries' },
                { index: 1, categoryId: 'c-alc', categoryName: 'Alcohol' },
            ]);
        });
        it('refuses when three categories were on offer and everything still lands in one (ABA-398 production case)', async () => {
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-bills', name: 'Bills & Utilities' },
                { id: 'c-fun', name: 'Entertainment' },
                { id: 'c-food', name: 'Food & Dining' },
            ]);
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food'], [1, 'c-food'], [2, 'c-food']]),
                proposals: [],
            });
            const { splits } = await service.runCategorySplit('a1', {
                amount: 33,
                receiptItems: [
                    { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 8 },
                    { description: 'Whisky G Loch 0,7l', canonicalName: 'Whisky G Loch 0,7l', totalPrice: 20 },
                    { description: 'Tulipan 9 Sztuk', canonicalName: 'Tulipan 9 Sztuk', totalPrice: 5 },
                ],
            }, 'u1');
            expect(splits).toEqual([]);
        });
    });
    describe('ReceiptFinalizerService.runCategorySplit with a deposit', () => {
        const RECEIPT_WITH_DEPOSIT = {
            amount: 204.5,
            depositAmount: 4.5,
            receiptItems: [{ description: 'Chleb', canonicalName: 'Chleb', totalPrice: 200 }],
        };
        beforeEach(() => {
            categorySplitterMock.classify.mockResolvedValue({
                assignments: new Map([[0, 'c-food']]),
                proposals: [],
            });
        });
        it('gives the deposit its own group, named in the account owner language', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            const deposit = splits.find((s) => s.categoryName === 'Kaucja');
            expect(deposit).toBeDefined();
            expect(deposit.amount).toBeCloseTo(4.5, 2);
            expect(deposit.categoryId).toBeNull();
            expect(JSON.stringify(splits)).not.toContain('proposed:');
        });
        it('splits a receipt that is otherwise a single category', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            expect(splits).toHaveLength(2);
            expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBeCloseTo(204.5, 2);
        });
        it('reuses the deposit category when the account already has it', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-food', name: 'Groceries' },
                { id: 'c-dep', name: 'Kaucja' },
            ]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            expect(splits.find((s) => s.categoryName === 'Kaucja').categoryId).toBe('c-dep');
        });
        it('treats a keyed deposit row with any name as the deposit group', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-food', name: 'Groceries', systemKey: 'groceries' },
                { id: 'c-dep', name: 'Zwrotne butelki', systemKey: 'deposit', nameCustomized: true },
                { id: 'c-dep-old', name: 'Kaucja', systemKey: null },
            ]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            const deposit = splits.find((s) => s.categoryId === 'c-dep');
            expect(deposit).toBeDefined();
            expect(deposit.categoryName).toBe('Zwrotne butelki');
        });
        it('reuses an existing deposit category named in another language after the owner switched language', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'en' } });
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-food', name: 'Groceries' },
                { id: 'c-dep', name: 'Kaucja' },
            ]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            const deposit = splits.find((s) => s.categoryId === 'c-dep');
            expect(deposit).toBeDefined();
            expect(deposit.categoryName).toBe('Kaucja');
            expect(splits.map((s) => s.categoryName)).not.toContain('Deposit');
        });
        it('prefers the deposit category in the owner language when several exist', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'en' } });
            prisma.category.findMany.mockResolvedValue([
                { id: 'c-food', name: 'Groceries' },
                { id: 'c-dep-pl', name: 'Kaucja' },
                { id: 'c-dep-en', name: 'Deposit' },
            ]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            expect(splits.find((s) => s.categoryName === 'Deposit').categoryId).toBe('c-dep-en');
        });
        it('is not subject to the 10% materiality floor that governs proposals', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'en' } });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            expect(splits.map((s) => s.categoryName)).toContain('Deposit');
        });
        it('resolves the deposit name from the account OWNER language, not the scanning member', async () => {
            prisma.user.findUnique.mockResolvedValue({ aiModel: null, language: 'en', timezone: 'UTC' });
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            const { splits } = await service.runCategorySplit('a1', RECEIPT_WITH_DEPOSIT, 'u1');
            expect(splits.map((s) => s.categoryName)).toContain('Kaucja');
            expect(splits.map((s) => s.categoryName)).not.toContain('Deposit');
            expect(prisma.accountMember.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { accountId: 'a1', role: 'owner' } }));
        });
        it('produces no split for a deposit-only receipt with no line items to classify', async () => {
            prisma.accountMember.findFirst.mockResolvedValue({ user: { language: 'pl' } });
            prisma.category.findMany.mockResolvedValue([{ id: 'c-food', name: 'Groceries' }]);
            categorySplitterMock.classify.mockResolvedValue({ assignments: new Map(), proposals: [] });
            const { splits, itemCategories } = await service.runCategorySplit('a1', { amount: 4.5, depositAmount: 4.5, receiptItems: [] }, 'u1');
            expect(splits).toEqual([]);
            expect(itemCategories).toEqual([]);
        });
    });
});
describe('ReceiptFinalizerService overall category', () => {
    const makeService = (split, rules = new Map()) => {
        const service = Object.create(receipt_finalizer_service_1.ReceiptFinalizerService.prototype);
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
        service.merchantRules = { getRulesMap: jest.fn().mockResolvedValue(rules) };
        service.buildReceiptExpense = jest.fn().mockResolvedValue({
            merchant: 'Biedronka',
            categoryId: 'c-build',
            categorySuggestion: 'Zakupy budowlane',
            receiptItems: [
                { description: 'Tost', totalPrice: 2.99 },
                { description: 'Śmietana', totalPrice: 3.85 },
                { description: 'Chusteczki', totalPrice: 9.99 },
            ],
            categorySplits: [],
        });
        service.runPriceCheck = jest.fn().mockResolvedValue([]);
        service.runCategorySplit = jest.fn().mockResolvedValue(split);
        return service;
    };
    it('drops the model pick when the lines were proposed into a new category', async () => {
        const service = makeService({
            splits: [],
            itemCategories: [
                { index: 0, categoryId: null, categoryName: 'Zakupy spożywcze' },
                { index: 1, categoryId: null, categoryName: 'Zakupy spożywcze' },
                { index: 2, categoryId: 'c-hyg', categoryName: 'Higiena osobista' },
            ],
        });
        const result = await service.finalizeReceipt({}, [], 'acc-1', 'user-1');
        expect(result.categoryId).toBe('c-hyg');
        expect(result.categorySuggestion).toBe('Higiena osobista');
    });
    it('leaves the receipt uncategorized when a proposal carries most of it', async () => {
        const service = makeService({
            splits: [
                { categoryId: null, categoryName: 'Zakupy spożywcze', amount: 30, percentage: 75, itemIndexes: [0, 1] },
                { categoryId: 'c-hyg', categoryName: 'Higiena osobista', amount: 10, percentage: 25, itemIndexes: [2] },
            ],
            itemCategories: [],
        });
        const result = await service.finalizeReceipt({}, [], 'acc-1', 'user-1');
        expect(result.categoryId).toBeNull();
        expect(result.categorySuggestion).toBe('Zakupy spożywcze');
    });
    it('never overrides a learned merchant rule', async () => {
        const service = makeService({ splits: [{ categoryId: null, categoryName: 'Zakupy spożywcze', amount: 30, percentage: 100, itemIndexes: [0] }], itemCategories: [] }, new Map([['biedronka', 'c-rule']]));
        const result = await service.finalizeReceipt({}, [], 'acc-1', 'user-1');
        expect(result.categoryId).toBe('c-rule');
    });
    it('never lets a renamed keyed deposit group win the overall category, even as the largest group', async () => {
        const service = makeService({
            splits: [
                { categoryId: 'c-dep', categoryName: 'Zwrotne butelki', amount: 60, percentage: 80, itemIndexes: [] },
                { categoryId: 'c-hyg', categoryName: 'Higiena osobista', amount: 15, percentage: 20, itemIndexes: [2] },
            ],
            itemCategories: [],
            depositCategoryIds: new Set(['c-dep']),
        });
        service.buildReceiptExpense = jest.fn().mockResolvedValue({
            merchant: 'Biedronka',
            categoryId: 'c-dep',
            categorySuggestion: 'Zwrotne butelki',
            receiptItems: [{ description: 'Chusteczki', totalPrice: 15 }],
            categorySplits: [],
        });
        const result = await service.finalizeReceipt({}, [], 'acc-1', 'user-1');
        expect(result.categoryId).not.toBe('c-dep');
        expect(result.categoryId).toBe('c-hyg');
    });
});
//# sourceMappingURL=receipt-finalizer.service.spec.js.map