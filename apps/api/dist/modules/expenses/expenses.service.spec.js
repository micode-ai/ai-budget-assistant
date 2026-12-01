"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const expenses_service_1 = require("./expenses.service");
function makeReceiptSplitServiceStub() {
    return { expireForExpense: jest.fn().mockResolvedValue(undefined) };
}
function makeCreatedHooksStub() {
    return { onExpenseCreated: jest.fn().mockResolvedValue(undefined) };
}
function makeTripShareCreateService() {
    let paidByUserId;
    let amount = 0;
    let currencyCode = 'USD';
    const upsertMock = jest.fn().mockImplementation(async (args) => {
        paidByUserId = args.create.paidByUserId;
        amount = args.create.amount;
        currencyCode = args.create.currencyCode;
        return { id: 'e-new' };
    });
    const findUniqueMock = jest
        .fn()
        .mockImplementationOnce(async () => null)
        .mockImplementationOnce(async () => ({
        id: 'e-new',
        accountId: 'trip-acc-1',
        amount,
        currencyCode,
        paidByUserId,
        category: null,
        items: [],
        expenseTags: [],
        categorySplits: [],
        projectExpenses: [],
        user: { name: 'Alice' },
    }));
    const shareDeleteMany = jest.fn().mockResolvedValue({});
    const shareCreateMany = jest.fn().mockResolvedValue({});
    const tx = {
        expense: { findUnique: findUniqueMock, upsert: upsertMock },
        expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
        project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
        projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
        expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
        tripExpenseShare: { deleteMany: shareDeleteMany, createMany: shareCreateMany },
    };
    const prisma = {
        $transaction: jest.fn(async (cb) => cb(tx)),
    };
    const cacheService = {
        delByPrefix: jest.fn().mockResolvedValue(undefined),
        del: jest.fn().mockResolvedValue(undefined),
    };
    const gamificationService = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, makeReceiptSplitServiceStub(), makeCreatedHooksStub());
    return { service, tx, shareCreateMany, shareDeleteMany, upsertMock };
}
describe('create — trip expense shares', () => {
    it('defaults paidByUserId to the creator and persists resolved shares', async () => {
        const { service, shareCreateMany, shareDeleteMany } = makeTripShareCreateService();
        const { expense } = await service.create('trip-acc-1', 'alice', {
            localId: 'client-1',
            amount: 90,
            currencyCode: 'USD',
            date: '2026-08-01',
            source: 'manual',
            splitType: 'equal',
            shares: [{ userId: 'alice', value: 0 }, { userId: 'bob', value: 0 }, { userId: 'carol', value: 0 }],
        });
        expect(expense.paidByUserId).toBe('alice');
        expect(shareDeleteMany).toHaveBeenCalledWith({ where: { expenseId: 'e-new' } });
        expect(shareCreateMany).toHaveBeenCalledTimes(1);
        const created = shareCreateMany.mock.calls[0][0].data;
        expect(created).toHaveLength(3);
        expect(created.find((s) => s.userId === 'carol')?.shareAmount).toBe(30);
        expect(created.every((s) => s.shareType === 'equal')).toBe(true);
    });
    it('uses an explicit paidByUserId when provided', async () => {
        const { service } = makeTripShareCreateService();
        const { expense } = await service.create('trip-acc-1', 'alice', {
            localId: 'client-2',
            amount: 40,
            currencyCode: 'USD',
            date: '2026-08-01',
            source: 'manual',
            paidByUserId: 'bob',
            splitType: 'exact',
            shares: [{ userId: 'bob', value: 40 }],
        });
        expect(expense.paidByUserId).toBe('bob');
    });
    it('does not touch tripExpenseShare when no shares are provided (non-trip expense, no-op)', async () => {
        const { service, shareCreateMany, shareDeleteMany } = makeTripShareCreateService();
        const { expense } = await service.create('acc-1', 'alice', {
            localId: 'client-3',
            amount: 10,
            currencyCode: 'USD',
            date: '2026-08-01',
            source: 'manual',
        });
        expect(expense.paidByUserId).toBe('alice');
        expect(shareCreateMany).not.toHaveBeenCalled();
        expect(shareDeleteMany).not.toHaveBeenCalled();
    });
    it('preserves an edited paidByUserId on the upsert update: branch (offline retry of the same localId)', async () => {
        const upsertMock = jest.fn().mockResolvedValue({ id: 'e-retry' });
        const existingRow = {
            id: 'e-retry',
            accountId: 'acc-1',
            amount: 10,
            currencyCode: 'USD',
            category: null,
            items: [],
            expenseTags: [],
            categorySplits: [],
            projectExpenses: [],
            user: { name: 'Alice' },
        };
        const findUniqueMock = jest
            .fn()
            .mockImplementationOnce(async () => null)
            .mockImplementationOnce(async () => ({ ...existingRow, paidByUserId: 'alice' }))
            .mockImplementationOnce(async () => ({ id: 'e-retry' }))
            .mockImplementationOnce(async () => ({ ...existingRow, paidByUserId: 'bob' }));
        const tx = {
            expense: { findUnique: findUniqueMock, upsert: upsertMock },
            expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
            tag: { findMany: jest.fn().mockResolvedValue([]) },
            expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
            project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
            projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
            expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
            tripExpenseShare: { deleteMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
        };
        const prisma = { $transaction: jest.fn(async (cb) => cb(tx)) };
        const cacheService = {
            delByPrefix: jest.fn().mockResolvedValue(undefined),
            del: jest.fn().mockResolvedValue(undefined),
        };
        const gamificationService = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
        const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
        const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, makeReceiptSplitServiceStub(), makeCreatedHooksStub());
        const dto = {
            localId: 'client-retry-1',
            amount: 10,
            currencyCode: 'USD',
            date: '2026-08-01',
            source: 'manual',
        };
        await service.create('acc-1', 'alice', dto);
        const { expense } = await service.create('acc-1', 'alice', { ...dto, paidByUserId: 'bob' });
        expect(upsertMock).toHaveBeenCalledTimes(2);
        const secondUpsertArgs = upsertMock.mock.calls[1][0];
        expect(secondUpsertArgs.update.paidByUserId).toBe('bob');
        expect(expense.paidByUserId).toBe('bob');
    });
});
function makeCreateHooksHandoffService() {
    const findUniqueMock = jest
        .fn()
        .mockImplementationOnce(async () => null)
        .mockImplementationOnce(async () => ({
        id: 'e-new-1',
        accountId: 'a1',
        amount: 15,
        currencyCode: 'PLN',
        category: null,
        merchant: null,
        source: 'manual',
        items: [],
        expenseTags: [],
        categorySplits: [],
        projectExpenses: [],
        user: { name: 'Alice' },
    }));
    const tx = {
        expense: {
            findUnique: findUniqueMock,
            upsert: jest.fn().mockResolvedValue({ id: 'e-new-1' }),
        },
        expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
        project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
        projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
        expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
        $transaction: jest.fn(async (cb) => cb(tx)),
    };
    const cacheService = {
        delByPrefix: jest.fn().mockResolvedValue(undefined),
        del: jest.fn().mockResolvedValue(undefined),
    };
    const gamificationService = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const createdHooks = makeCreatedHooksStub();
    const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, makeReceiptSplitServiceStub(), createdHooks);
    return { service, createdHooks, findUniqueMock, tx };
}
describe('create() hands off to ExpenseCreatedHooksService', () => {
    it('calls onExpenseCreated with the resolved expense and an empty learnableItems list for a new, item-less expense', async () => {
        const { service, createdHooks } = makeCreateHooksHandoffService();
        const { expense, isNew } = await service.create('a1', 'u1', {
            localId: 'client-hooks-1',
            amount: 15,
            currencyCode: 'PLN',
            date: '2026-06-15',
            source: 'manual',
        });
        expect(isNew).toBe(true);
        await new Promise((r) => setImmediate(r));
        expect(createdHooks.onExpenseCreated).toHaveBeenCalledTimes(1);
        expect(createdHooks.onExpenseCreated).toHaveBeenCalledWith('a1', 'u1', expect.objectContaining({ id: expense.id }), [], { mergeWithExpenseId: undefined });
    });
    it('does not call onExpenseCreated when the create resolves to an existing (non-new) expense', async () => {
        const upsertMock = jest.fn().mockResolvedValue({ id: 'e-existing' });
        const existingRow = {
            id: 'e-existing',
            accountId: 'a1',
            amount: 10,
            currencyCode: 'USD',
            category: null,
            items: [],
            expenseTags: [],
            categorySplits: [],
            projectExpenses: [],
            user: { name: 'Alice' },
        };
        const findUniqueMock = jest
            .fn()
            .mockImplementationOnce(async () => ({ id: 'e-existing' }))
            .mockImplementationOnce(async () => existingRow);
        const tx = {
            expense: { findUnique: findUniqueMock, upsert: upsertMock },
            expenseItem: { createMany: jest.fn().mockResolvedValue({}) },
            tag: { findMany: jest.fn().mockResolvedValue([]) },
            expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
            project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
            projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
            expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
        };
        const prisma = { $transaction: jest.fn(async (cb) => cb(tx)) };
        const cacheService = { delByPrefix: jest.fn().mockResolvedValue(undefined), del: jest.fn().mockResolvedValue(undefined) };
        const gamificationService = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
        const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
        const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
        const createdHooks = makeCreatedHooksStub();
        const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, makeReceiptSplitServiceStub(), createdHooks);
        const { isNew } = await service.create('a1', 'u1', {
            localId: 'client-existing-1',
            amount: 10,
            currencyCode: 'USD',
            date: '2026-08-01',
            source: 'manual',
        });
        expect(isNew).toBe(false);
        await new Promise((r) => setImmediate(r));
        expect(createdHooks.onExpenseCreated).not.toHaveBeenCalled();
    });
});
function makeCategorizedItemsCreateService(opts = {}) {
    const createManyMock = jest.fn().mockResolvedValue({});
    const itemCountMock = jest.fn().mockResolvedValue(opts.storedItemCount ?? 0);
    const findUniqueMock = jest
        .fn()
        .mockImplementationOnce(async () => (opts.existing ? { id: 'e-items-1', clientId: 'client-items-1' } : null))
        .mockImplementationOnce(async () => ({
        id: 'e-items-1',
        accountId: 'a1',
        amount: 8,
        currencyCode: 'PLN',
        category: null,
        merchant: null,
        source: 'manual',
        items: [],
        expenseTags: [],
        categorySplits: [],
        projectExpenses: [],
        user: { name: 'Alice' },
    }));
    const tx = {
        expense: {
            findUnique: findUniqueMock,
            upsert: jest.fn().mockResolvedValue({ id: 'e-items-1' }),
        },
        expenseItem: { createMany: createManyMock, count: itemCountMock },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        expenseTag: { createMany: jest.fn().mockResolvedValue({}) },
        project: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(null) },
        projectExpense: { upsert: jest.fn().mockResolvedValue({}) },
        expenseCategorySplit: { createMany: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
        category: {
            findFirst: jest.fn().mockResolvedValue({ id: 'c-alc' }),
            findMany: jest.fn().mockResolvedValue([]),
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest
                .fn()
                .mockImplementation(({ data }) => Promise.resolve({ id: `c-${String(data.name).toLowerCase()}` })),
        },
        expense: tx.expense,
        $transaction: jest.fn(async (cb) => cb(tx)),
    };
    const cacheService = {
        delByPrefix: jest.fn().mockResolvedValue(undefined),
        del: jest.fn().mockResolvedValue(undefined),
    };
    const gamificationService = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
    const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined), dismissForExpense: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const createdHooks = makeCreatedHooksStub();
    const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, makeReceiptSplitServiceStub(), createdHooks);
    return { service, prisma, createManyMock, createdHooks, itemCountMock };
}
describe('create with categorized receipt items', () => {
    const baseDto = {
        localId: 'client-items-1',
        amount: 8,
        currencyCode: 'PLN',
        date: '2026-08-01',
        source: 'manual',
        items: [
            { description: 'Piwo', canonicalName: 'Piwo Żywiec', totalPrice: 8, categoryId: 'Alcohol' },
        ],
    };
    it('persists each item categoryId', async () => {
        const { service, prisma, createManyMock } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', baseDto);
        expect(prisma.category.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ accountId: 'a1' }) }));
        const written = createManyMock.mock.calls[0][0].data;
        expect(written).toHaveLength(1);
        expect(written[0].categoryId).toBe('c-alc');
    });
    it('does not add the lines again when a retry reaches a row that already has them', async () => {
        const { service, createManyMock } = makeCategorizedItemsCreateService({ existing: true, storedItemCount: 1 });
        await service.create('a1', 'u1', baseDto);
        expect(createManyMock).not.toHaveBeenCalled();
    });
    it('writes the lines on a retry that reaches a row with none', async () => {
        const { service, createManyMock } = makeCategorizedItemsCreateService({ existing: true, storedItemCount: 0 });
        await service.create('a1', 'u1', baseDto);
        expect(createManyMock).toHaveBeenCalledTimes(1);
    });
    it('does not count stored lines for a brand-new row', async () => {
        const { service, itemCountMock } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', baseDto);
        expect(itemCountMock).not.toHaveBeenCalled();
    });
    it('computes learnableItems from every categorized item and hands them to the created-hooks service', async () => {
        const { service, createdHooks } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', baseDto);
        await new Promise((resolve) => setImmediate(resolve));
        expect(createdHooks.onExpenseCreated).toHaveBeenCalledWith('a1', 'u1', expect.objectContaining({ id: 'e-items-1' }), [{ ruleKey: 'Piwo', categoryId: 'c-alc' }], { mergeWithExpenseId: undefined });
    });
    it('resolves a repeated item category once, so two lines cannot race into a duplicate-category P2002', async () => {
        const { service, prisma, createManyMock } = makeCategorizedItemsCreateService();
        prisma.category.findFirst.mockResolvedValue(null);
        await service.create('a1', 'u1', {
            ...baseDto,
            items: [
                { description: 'Piwo', canonicalName: 'Piwo Żywiec', totalPrice: 8, categoryId: 'Alcohol' },
                { description: 'Wino', canonicalName: 'Wino Carlo Rossi', totalPrice: 20, categoryId: 'Alcohol' },
                { description: 'Chleb', canonicalName: 'Chleb', totalPrice: 5, categoryId: 'Groceries' },
            ],
        });
        expect(prisma.category.create).toHaveBeenCalledTimes(2);
        const written = createManyMock.mock.calls[0][0].data;
        expect(written.map((w) => w.categoryId)).toEqual(['c-alcohol', 'c-alcohol', 'c-groceries']);
    });
    it('does not fail create when the created-hooks call rejects', async () => {
        const { service, createdHooks } = makeCategorizedItemsCreateService();
        createdHooks.onExpenseCreated.mockRejectedValue(new Error('boom'));
        let unhandled;
        const onUnhandledRejection = (reason) => {
            unhandled = reason;
        };
        process.on('unhandledRejection', onUnhandledRejection);
        try {
            await expect(service.create('a1', 'u1', baseDto)).resolves.toEqual(expect.objectContaining({ isNew: true }));
            expect(createdHooks.onExpenseCreated).toHaveBeenCalled();
            await new Promise((resolve) => setImmediate(resolve));
            expect(unhandled).toBeUndefined();
        }
        finally {
            process.off('unhandledRejection', onUnhandledRejection);
        }
    });
    it('persists the returnable-packaging deposit alongside the discount', async () => {
        const { service, prisma } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', { ...baseDto, discountAmount: 70.34, depositAmount: 4.5 });
        expect(prisma.expense.upsert).toHaveBeenCalledWith(expect.objectContaining({
            create: expect.objectContaining({ discountAmount: 70.34, depositAmount: 4.5 }),
        }));
    });
    it('persists the deposit on the create-upsert\'s update: branch too (offline retry)', async () => {
        const { service, prisma } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', { ...baseDto, discountAmount: 70.34, depositAmount: 4.5 });
        expect(prisma.expense.upsert).toHaveBeenCalledWith(expect.objectContaining({
            update: expect.objectContaining({ discountAmount: 70.34, depositAmount: 4.5 }),
        }));
    });
    it('stores the receipt fingerprint on both upsert branches, and never clears one', async () => {
        const fp = 'c'.repeat(64);
        const { service, prisma } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', { ...baseDto, receiptFingerprint: fp });
        const args = prisma.expense.upsert.mock.calls[0][0];
        expect(args.create.receiptFingerprint).toBe(fp);
        expect(args.update.receiptFingerprint).toBe(fp);
        const again = makeCategorizedItemsCreateService();
        await again.service.create('a1', 'u1', { ...baseDto });
        const bare = again.prisma.expense.upsert.mock.calls[0][0];
        expect('receiptFingerprint' in bare.create).toBe(false);
        expect('receiptFingerprint' in bare.update).toBe(false);
    });
    it('stores createdByOAuthClientId on the create branch only, from the options argument', async () => {
        const { service, prisma } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', { ...baseDto }, { createdByOAuthClientId: 'client-db-1' });
        const args = prisma.expense.upsert.mock.calls[0][0];
        expect(args.create.createdByOAuthClientId).toBe('client-db-1');
        expect('createdByOAuthClientId' in args.update).toBe(false);
    });
    it('ignores a createdByOAuthClientId smuggled in the dto', async () => {
        const { service, prisma } = makeCategorizedItemsCreateService();
        await service.create('a1', 'u1', { ...baseDto, createdByOAuthClientId: 'forged' });
        const args = prisma.expense.upsert.mock.calls[0][0];
        expect('createdByOAuthClientId' in args.create).toBe(false);
        expect('createdByOAuthClientId' in args.update).toBe(false);
    });
});
function makeItemsService(expense) {
    const prisma = {
        expense: {
            findFirst: jest.fn().mockResolvedValue({
                ...expense,
                amount: 10,
                user: { name: 'Tester' },
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        expenseItem: {
            findMany: jest.fn().mockResolvedValue([]),
            findFirst: jest.fn().mockResolvedValue({ id: 'item-1', expenseId: expense.id }),
            create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'item-new', ...data })),
            update: jest.fn().mockResolvedValue({ id: 'item-1' }),
        },
        expenseCategorySplit: {
            findMany: jest.fn().mockResolvedValue([]),
            updateMany: jest.fn().mockResolvedValue({}),
            createMany: jest.fn().mockResolvedValue({}),
        },
    };
    const cacheService = { delByPrefix: jest.fn(), del: jest.fn() };
    const service = new expenses_service_1.ExpensesService(prisma, {}, cacheService, {}, {}, makeReceiptSplitServiceStub(), makeCreatedHooksStub());
    return { service, prisma };
}
describe('expense items CRUD resolves clientId to the server PK', () => {
    const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
    it('getItems queries expense_items by the server PK when addressed by clientId', async () => {
        const { service, prisma } = makeItemsService(expense);
        await service.getItems('acc-1', 'local-uuid-1');
        expect(prisma.expenseItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ expenseId: 'server-pk-1', isDeleted: false }),
        }));
    });
    it('createItem writes the server PK into expense_items.expenseId', async () => {
        const { service, prisma } = makeItemsService(expense);
        await service.createItem('acc-1', 'local-uuid-1', {
            description: 'Piwo',
            totalPrice: 9.99,
        });
        expect(prisma.expenseItem.create).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ expenseId: 'server-pk-1' }),
        }));
    });
    it('updateItem looks the item up by the server PK', async () => {
        const { service, prisma } = makeItemsService(expense);
        await service.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 5 });
        expect(prisma.expenseItem.findFirst).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ id: 'item-1', expenseId: 'server-pk-1' }),
        }));
    });
    it('removeItem looks the item up by the server PK', async () => {
        const { service, prisma } = makeItemsService(expense);
        await service.removeItem('acc-1', 'local-uuid-1', 'item-1');
        expect(prisma.expenseItem.findFirst).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ id: 'item-1', expenseId: 'server-pk-1' }),
        }));
    });
    it('still works when addressed by the server PK directly', async () => {
        const { service, prisma } = makeItemsService(expense);
        await service.getItems('acc-1', 'server-pk-1');
        expect(prisma.expenseItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: expect.objectContaining({ expenseId: 'server-pk-1' }),
        }));
    });
});
describe('child-row edits touch the parent expense updatedAt', () => {
    const expense = { id: 'server-pk-1', clientId: 'local-uuid-1' };
    const touched = (prisma) => prisma.expense.updateMany.mock.calls.filter((c) => c[0]?.data?.updatedAt instanceof Date);
    function withTouch() {
        const made = makeItemsService(expense);
        made.prisma.$transaction = jest.fn(async (cb) => cb(made.prisma));
        return made;
    }
    it.each([
        ['createItem', (s) => s.createItem('acc-1', 'local-uuid-1', { description: 'x', totalPrice: 1 })],
        ['updateItem', (s) => s.updateItem('acc-1', 'local-uuid-1', 'item-1', { totalPrice: 2 })],
        ['removeItem', (s) => s.removeItem('acc-1', 'local-uuid-1', 'item-1')],
    ])('%s bumps the resolved server PK, scoped to the account', async (_name, run) => {
        const { service, prisma } = withTouch();
        await run(service);
        const calls = touched(prisma);
        expect(calls).toHaveLength(1);
        expect(calls[0][0].where).toEqual({ id: 'server-pk-1', accountId: 'acc-1' });
    });
    it('setSplits bumps the expense inside its transaction', async () => {
        const { service, prisma } = withTouch();
        const tx = {
            expense: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUnique: jest.fn().mockResolvedValue(null) },
            expenseCategorySplit: { updateMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
        };
        prisma.$transaction = jest.fn(async (cb) => cb(tx));
        jest.spyOn(service, 'resolveCategoryId').mockResolvedValue('cat-pk-1');
        await service.setSplits('acc-1', 'server-pk-1', [{ categoryId: 'c1', amount: 10, percentage: 100 }]);
        expect(tx.expense.updateMany).toHaveBeenCalledWith({
            where: { id: 'server-pk-1', accountId: 'acc-1' },
            data: { updatedAt: expect.any(Date) },
        });
        expect(tx.expenseCategorySplit.createMany.mock.calls[0][0].data[0].categoryId).toBe('cat-pk-1');
    });
    it('setSplits refuses a category that is not in this account (ABA-809)', async () => {
        const { service, prisma } = withTouch();
        prisma.$transaction = jest.fn();
        const resolve = jest.spyOn(service, 'resolveCategoryId').mockResolvedValue(null);
        await expect(service.setSplits('acc-1', 'server-pk-1', [{ categoryId: 'foreign-cat', amount: 10, percentage: 100 }])).rejects.toThrow('Unknown category');
        expect(resolve).toHaveBeenCalledWith('foreign-cat', 'acc-1');
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });
    it('removeSplits bumps the expense', async () => {
        const { service, prisma } = withTouch();
        await service.removeSplits('acc-1', 'server-pk-1');
        const calls = touched(prisma);
        expect(calls).toHaveLength(1);
        expect(calls[0][0].where).toEqual({ id: 'server-pk-1', accountId: 'acc-1' });
    });
});
const SPLIT_ITEMS = [
    { totalPrice: 180, categoryId: 'c-food', category: { name: 'Groceries' } },
    { totalPrice: 35, categoryId: 'c-home', category: { name: 'Household' } },
    { totalPrice: 25, categoryId: 'c-alc', category: { name: 'Alcohol' } },
];
function makeSplitDefenceService(opts = {}) {
    const amount = opts.amount ?? 240;
    const items = opts.items ?? SPLIT_ITEMS;
    const splits = opts.splits ?? [{ id: 'sp-1' }, { id: 'sp-2' }, { id: 'sp-3' }];
    const splitFindMany = jest.fn().mockResolvedValue(splits);
    const splitUpdateMany = jest.fn().mockResolvedValue({});
    const splitCreateMany = jest.fn().mockResolvedValue({});
    const itemFindMany = jest.fn().mockResolvedValue(items);
    const expenseRow = {
        id: 'e-split-1',
        clientId: 'local-split-1',
        accountId: 'acc-1',
        amount,
        discountAmount: opts.discount ?? null,
        currencyCode: 'PLN',
        category: null,
        items: [],
        expenseTags: [],
        categorySplits: [],
        projectExpenses: [],
        user: { name: 'Alice' },
    };
    const tx = {
        expense: {
            update: jest.fn().mockResolvedValue({}),
            findUnique: jest.fn().mockResolvedValue(expenseRow),
        },
        expenseItem: { findMany: itemFindMany },
        expenseCategorySplit: {
            findMany: splitFindMany,
            updateMany: splitUpdateMany,
            createMany: splitCreateMany,
        },
        tag: { findMany: jest.fn().mockResolvedValue([]) },
        expenseTag: { updateMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
        project: { findUnique: jest.fn().mockResolvedValue(null) },
        projectExpense: { updateMany: jest.fn().mockResolvedValue({}), upsert: jest.fn().mockResolvedValue({}) },
        tripExpenseShare: { deleteMany: jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({}) },
    };
    const expenseFindUnique = jest.fn().mockResolvedValue({ discountAmount: opts.discount ?? null });
    const prisma = {
        category: {
            findUnique: jest.fn().mockResolvedValue(null),
            findMany: jest.fn().mockResolvedValue([]),
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: 'c-created' }),
        },
        expense: {
            findFirst: jest.fn().mockResolvedValue(expenseRow),
            update: jest.fn().mockResolvedValue({}),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            findUnique: expenseFindUnique,
        },
        expenseItem: {
            findMany: itemFindMany,
            findFirst: jest.fn().mockResolvedValue({ id: 'item-1', expenseId: 'e-split-1' }),
            create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'item-new', ...data })),
            update: jest.fn().mockResolvedValue({ id: 'item-1' }),
        },
        expenseCategorySplit: {
            findMany: splitFindMany,
            updateMany: splitUpdateMany,
            createMany: splitCreateMany,
        },
        $transaction: jest.fn(async (cb) => cb(tx)),
    };
    const cacheService = { delByPrefix: jest.fn(), del: jest.fn().mockResolvedValue(undefined) };
    const merchantRulesService = { upsertRule: jest.fn().mockResolvedValue(undefined) };
    const service = new expenses_service_1.ExpensesService(prisma, {}, cacheService, { dismissForExpense: jest.fn().mockResolvedValue(undefined) }, merchantRulesService, makeReceiptSplitServiceStub(), makeCreatedHooksStub());
    return { service, prisma, tx, splitFindMany, splitUpdateMany, splitCreateMany, itemFindMany };
}
function createdSplitTotal(createMany) {
    const rows = createMany.mock.calls[0][0].data;
    return rows.reduce((cents, r) => cents + Math.round(r.amount * 100), 0) / 100;
}
describe('split invariant is defended after creation', () => {
    describe('update() — amount edit', () => {
        it('leaves the stored category alone when the patched categoryId cannot be resolved', async () => {
            const { service, tx } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', {
                categoryId: '11111111-1111-4111-8111-111111111111',
            });
            const data = tx.expense.update.mock.calls[0][0].data;
            expect(data.categoryId).toBeUndefined();
        });
        it('still clears the category when the caller explicitly asks for it', async () => {
            const { service, tx } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { categoryId: null });
            const data = tx.expense.update.mock.calls[0][0].data;
            expect(data.categoryId).toBeNull();
        });
        it('removes the split when the corrected amount no longer reconciles with the items', async () => {
            const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { amount: 200 });
            expect(splitUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({ expenseId: 'e-split-1', isDeleted: false }),
                data: { isDeleted: true },
            }));
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
        it('rewrites a split that sums to the new amount exactly when the items still reconcile', async () => {
            const { service, splitCreateMany } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { amount: 238 });
            expect(splitCreateMany).toHaveBeenCalledTimes(1);
            expect(createdSplitTotal(splitCreateMany)).toBe(238);
            const rows = splitCreateMany.mock.calls[0][0].data;
            expect(rows).toHaveLength(3);
            expect(rows.find((r) => r.categoryId === 'c-food').amount).toBe(178);
            expect(rows.every((r) => r.expenseId === 'e-split-1')).toBe(true);
        });
        it('keeps the split of a receipt whose basket coupon explains the gap', async () => {
            const { service, splitCreateMany } = makeSplitDefenceService({
                amount: 200,
                discount: 20,
                items: [
                    { totalPrice: 100, categoryId: 'c-food', category: { name: 'Groceries' } },
                    { totalPrice: 60, categoryId: 'c-home', category: { name: 'Household' } },
                    { totalPrice: 40, categoryId: 'c-alc', category: { name: 'Alcohol' } },
                ],
            });
            await service.update('acc-1', 'e-split-1', { amount: 180 });
            expect(splitCreateMany).toHaveBeenCalledTimes(1);
            expect(createdSplitTotal(splitCreateMany)).toBe(180);
            const rows = splitCreateMany.mock.calls[0][0].data;
            expect(rows.find((r) => r.categoryId === 'c-food').amount).toBe(90);
            expect(rows.find((r) => r.categoryId === 'c-home').amount).toBe(54);
            expect(rows.find((r) => r.categoryId === 'c-alc').amount).toBe(36);
        });
        it('removes that same split when no discount was recorded to explain the gap', async () => {
            const { service, splitCreateMany } = makeSplitDefenceService({
                amount: 200,
                discount: null,
                items: [
                    { totalPrice: 100, categoryId: 'c-food', category: { name: 'Groceries' } },
                    { totalPrice: 60, categoryId: 'c-home', category: { name: 'Household' } },
                    { totalPrice: 40, categoryId: 'c-alc', category: { name: 'Alcohol' } },
                ],
            });
            await service.update('acc-1', 'e-split-1', { amount: 180 });
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
        it('leaves an expense that has no splits completely untouched', async () => {
            const { service, splitUpdateMany, splitCreateMany, itemFindMany } = makeSplitDefenceService({
                splits: [],
            });
            await service.update('acc-1', 'e-split-1', { amount: 200 });
            expect(splitUpdateMany).not.toHaveBeenCalled();
            expect(splitCreateMany).not.toHaveBeenCalled();
            expect(itemFindMany).not.toHaveBeenCalled();
        });
        it('does not re-derive when the update leaves the amount alone', async () => {
            const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { description: 'Biedronka' });
            expect(splitUpdateMany).not.toHaveBeenCalled();
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
        it('does not re-derive when the amount is resubmitted unchanged', async () => {
            const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { amount: 240, notes: 'x' });
            expect(splitUpdateMany).not.toHaveBeenCalled();
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
        it('persists depositAmount', async () => {
            const { service, tx } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', { depositAmount: 2.5 });
            expect(tx.expense.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ depositAmount: 2.5 }),
            }));
        });
        it('persists isRecurring/recurringId/recurringPeriod', async () => {
            const { service, tx } = makeSplitDefenceService({ amount: 240 });
            await service.update('acc-1', 'e-split-1', {
                isRecurring: true,
                recurringId: 'r-1234',
                recurringPeriod: 'monthly',
            });
            expect(tx.expense.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    isRecurring: true,
                    recurringId: 'r-1234',
                    recurringPeriod: 'monthly',
                }),
            }));
        });
    });
    describe('tag re-send', () => {
        it('revives a re-sent tag link that the soft-delete pass and skipDuplicates would otherwise leave deleted', async () => {
            const { service, tx } = makeSplitDefenceService({ amount: 240 });
            tx.tag.findMany.mockResolvedValue([{ id: 'tag-A' }, { id: 'tag-B' }]);
            tx.tag.updateMany = jest.fn().mockResolvedValue({});
            await service.update('acc-1', 'e-split-1', { tagIds: ['tag-A', 'tag-B'] });
            expect(tx.expenseTag.updateMany).toHaveBeenCalledWith({
                where: { expenseId: 'e-split-1', tagId: { in: ['tag-A', 'tag-B'] } },
                data: { isDeleted: false },
            });
        });
    });
    describe('item edits', () => {
        it('removeItem re-derives and drops a split the surviving lines no longer support', async () => {
            const { service, splitUpdateMany, splitCreateMany, itemFindMany } = makeSplitDefenceService({
                amount: 240,
            });
            itemFindMany.mockResolvedValue(SPLIT_ITEMS.slice(0, 2));
            await service.removeItem('acc-1', 'local-split-1', 'item-1');
            expect(splitUpdateMany).toHaveBeenCalled();
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
        it('updateItem re-derives a split that still sums to the amount exactly', async () => {
            const { service, splitCreateMany, itemFindMany } = makeSplitDefenceService({ amount: 240 });
            itemFindMany.mockResolvedValue([
                SPLIT_ITEMS[0],
                { totalPrice: 40, categoryId: 'c-home', category: { name: 'Household' } },
                SPLIT_ITEMS[2],
            ]);
            await service.updateItem('acc-1', 'local-split-1', 'item-1', { totalPrice: 40 });
            expect(splitCreateMany).toHaveBeenCalledTimes(1);
            expect(createdSplitTotal(splitCreateMany)).toBe(240);
        });
        it('createItem re-derives the split, since a new line moves the reconciliation', async () => {
            const { service, splitCreateMany, itemFindMany } = makeSplitDefenceService({ amount: 240 });
            itemFindMany.mockResolvedValue([
                { totalPrice: 175, categoryId: 'c-food', category: { name: 'Groceries' } },
                SPLIT_ITEMS[1],
                SPLIT_ITEMS[2],
                { totalPrice: 5, categoryId: 'c-home', category: { name: 'Household' } },
            ]);
            await service.createItem('acc-1', 'local-split-1', { description: 'Gąbki', totalPrice: 5 });
            expect(splitCreateMany).toHaveBeenCalledTimes(1);
            expect(createdSplitTotal(splitCreateMany)).toBe(240);
        });
        it('leaves an expense with no splits untouched on every item path', async () => {
            const { service, splitUpdateMany, splitCreateMany } = makeSplitDefenceService({ splits: [] });
            await service.createItem('acc-1', 'local-split-1', { description: 'x', totalPrice: 1 });
            await service.updateItem('acc-1', 'local-split-1', 'item-1', { totalPrice: 2 });
            await service.removeItem('acc-1', 'local-split-1', 'item-1');
            expect(splitUpdateMany).not.toHaveBeenCalled();
            expect(splitCreateMany).not.toHaveBeenCalled();
        });
    });
});
describe('remove — receipt-split cleanup', () => {
    it('fires receiptSplitService.expireForExpense (real DI) with the resolved expense id when a receipt is deleted', async () => {
        const prisma = {
            expense: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'e-1',
                    accountId: 'acc-1',
                    category: null,
                    items: [],
                    expenseTags: [],
                    categorySplits: [],
                    projectExpenses: [],
                    user: { name: 'Alice' },
                }),
                update: jest.fn().mockResolvedValue({}),
            },
        };
        const cacheService = { delByPrefix: jest.fn(), del: jest.fn().mockResolvedValue(undefined) };
        const gamificationService = {};
        const anomalyService = { dismissForExpense: jest.fn().mockResolvedValue(undefined) };
        const merchantRulesService = {};
        const receiptSplitService = { expireForExpense: jest.fn().mockResolvedValue(undefined) };
        const service = new expenses_service_1.ExpensesService(prisma, gamificationService, cacheService, anomalyService, merchantRulesService, receiptSplitService, makeCreatedHooksStub());
        await service.remove('acc-1', 'e-1');
        expect(receiptSplitService.expireForExpense).toHaveBeenCalledWith('e-1');
    });
});
describe('a hand-made split survives an amount edit', () => {
    const MANUAL_SPLITS = [
        { id: 'sp-1', categoryId: 'c-a', amount: 150 },
        { id: 'sp-2', categoryId: 'c-b', amount: 50 },
    ];
    it('rescales proportionally instead of deleting, when the expense has no line items', async () => {
        const { service, splitCreateMany } = makeSplitDefenceService({
            amount: 200,
            items: [],
            splits: MANUAL_SPLITS,
        });
        await service.update('acc-1', 'e-split-1', { amount: 250 });
        expect(splitCreateMany).toHaveBeenCalled();
        const rows = splitCreateMany.mock.calls[0][0].data;
        expect(rows).toHaveLength(2);
        expect(rows.find((r) => r.categoryId === 'c-a').amount).toBe(187.5);
        expect(rows.find((r) => r.categoryId === 'c-b').amount).toBe(62.5);
        expect(createdSplitTotal(splitCreateMany)).toBe(250);
    });
    it('rescales when the expense has items but none of them carry a category', async () => {
        const { service, splitCreateMany } = makeSplitDefenceService({
            amount: 200,
            items: [
                { totalPrice: 120, categoryId: null },
                { totalPrice: 80, categoryId: null },
            ],
            splits: MANUAL_SPLITS,
        });
        await service.update('acc-1', 'e-split-1', { amount: 250 });
        expect(splitCreateMany).toHaveBeenCalled();
        expect(createdSplitTotal(splitCreateMany)).toBe(250);
    });
    it('still re-derives from the items when they DO carry categories', async () => {
        const { service, splitCreateMany } = makeSplitDefenceService({
            amount: 240,
            splits: MANUAL_SPLITS,
        });
        await service.update('acc-1', 'e-split-1', { amount: 238 });
        const rows = splitCreateMany.mock.calls[0][0].data;
        expect(rows.map((r) => r.categoryId).sort()).toEqual(['c-alc', 'c-food', 'c-home']);
        expect(createdSplitTotal(splitCreateMany)).toBe(238);
    });
});
describe('update() — a budget-mirror share row', () => {
    it('ignores amount, currency and date, keeps the category edit', async () => {
        const { service, prisma, tx } = makeSplitDefenceService({ amount: 50 });
        const row = await prisma.expense.findFirst();
        prisma.expense.findFirst.mockResolvedValue({ ...row, source: 'group' });
        prisma.category.findFirst.mockResolvedValue({ id: 'c-mine' });
        await service.update('acc-1', 'e-split-1', {
            amount: 999,
            currencyCode: 'EUR',
            date: '2026-01-01',
            categoryId: 'c-mine',
            notes: 'shared flat',
        });
        const data = tx.expense.update.mock.calls[0][0].data;
        expect(data.amount).toBeUndefined();
        expect(data.currencyCode).toBeUndefined();
        expect(data.date).toBeUndefined();
        expect(data.notes).toBe('shared flat');
    });
    it('an ordinary row still takes all three', async () => {
        const { service, tx } = makeSplitDefenceService({ amount: 50 });
        await service.update('acc-1', 'e-split-1', { amount: 60, currencyCode: 'EUR', date: '2026-01-01' });
        const data = tx.expense.update.mock.calls[0][0].data;
        expect(data).toEqual(expect.objectContaining({ amount: 60, currencyCode: 'EUR', date: new Date('2026-01-01') }));
    });
});
describe('ExpensesService — createdByApp attribution', () => {
    function makeService(row) {
        const prisma = {
            expense: {
                findMany: jest.fn().mockResolvedValue([row]),
                count: jest.fn().mockResolvedValue(1),
                findFirst: jest.fn().mockResolvedValue(row),
            },
        };
        const service = new expenses_service_1.ExpensesService(prisma, {}, { delByPrefix: jest.fn(), del: jest.fn() }, {}, {}, makeReceiptSplitServiceStub(), makeCreatedHooksStub());
        return { service, prisma };
    }
    const appRow = {
        id: 'e-1',
        amount: 10,
        user: { name: 'Alice' },
        createdByOAuthClient: { id: 'db-uuid-1', clientId: 'aba_ci_public', name: 'AI Accounting' },
    };
    it('findAll selects the creating app and maps it to {id: public clientId, name}', async () => {
        const { service, prisma } = makeService(appRow);
        const result = await service.findAll('acc-1', {});
        const select = prisma.expense.findMany.mock.calls[0][0].select;
        expect(select.createdByOAuthClient).toEqual({ select: { clientId: true, name: true } });
        expect(result.data[0]).toEqual(expect.objectContaining({
            createdByUserName: 'Alice',
            createdByApp: { id: 'aba_ci_public', name: 'AI Accounting' },
        }));
        expect(result.data[0]).not.toHaveProperty('createdByOAuthClient');
    });
    it('findOne includes the creating app and maps it', async () => {
        const { service, prisma } = makeService(appRow);
        const result = await service.findOne('acc-1', 'e-1');
        const include = prisma.expense.findFirst.mock.calls[0][0].include;
        expect(include.createdByOAuthClient).toEqual({ select: { clientId: true, name: true } });
        expect(result.createdByApp).toEqual({ id: 'aba_ci_public', name: 'AI Accounting' });
    });
    it('maps createdByApp to null for an expense created in the app', async () => {
        const { service } = makeService({ id: 'e-2', user: { name: 'Bob' }, createdByOAuthClient: null });
        const result = await service.findOne('acc-1', 'e-2');
        expect(result.createdByApp).toBeNull();
        expect(result).not.toHaveProperty('createdByOAuthClient');
    });
    it('never returns the scalar createdByOAuthClientId (the OAuthClient db id) (I2)', async () => {
        const { service } = makeService({ ...appRow, createdByOAuthClientId: 'db-uuid-1' });
        const one = await service.findOne('acc-1', 'e-1');
        expect(one).not.toHaveProperty('createdByOAuthClientId');
        expect(JSON.stringify(one)).not.toContain('db-uuid-1');
        const all = await service.findAll('acc-1', {});
        expect(all.data[0]).not.toHaveProperty('createdByOAuthClientId');
    });
});
//# sourceMappingURL=expenses.service.spec.js.map