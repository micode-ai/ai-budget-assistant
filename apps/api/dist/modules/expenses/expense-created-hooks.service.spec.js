"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const expense_created_hooks_service_1 = require("./expense-created-hooks.service");
function makeReconcileHooksService(overrides = {}) {
    const newExpense = overrides.newExpense ?? {
        id: 'e-new',
        amount: 15,
        currencyCode: 'PLN',
        date: new Date('2026-06-15'),
        merchant: 'Żabka',
        description: 'Żabka',
        source: 'manual',
    };
    const stubs = overrides.stubs ?? [
        { id: 'stub-1', merchant: 'Żabka', description: 'Żabka' },
    ];
    const stubUpdateMock = jest.fn().mockResolvedValue({});
    const prisma = {
        expense: {
            findFirst: jest.fn().mockResolvedValue(newExpense),
            findMany: jest.fn().mockResolvedValue(stubs),
            update: stubUpdateMock,
        },
    };
    const cacheService = {
        delByPrefix: jest.fn().mockResolvedValue(undefined),
        del: jest.fn().mockResolvedValue(undefined),
    };
    const anomalyService = {
        checkExpense: jest.fn().mockResolvedValue(undefined),
        dismissForExpense: jest.fn().mockResolvedValue(undefined),
    };
    const service = new expense_created_hooks_service_1.ExpenseCreatedHooksService(prisma, anomalyService, cacheService);
    return { service, prisma, cacheService, anomalyService, stubUpdateMock };
}
describe('reconcileNotificationStub (Tier 1 Case A)', () => {
    it('soft-deletes a matching notification stub when a richer (manual) expense is created', async () => {
        const { service, prisma, stubUpdateMock } = makeReconcileHooksService();
        await service.reconcileNotificationStub('acc-1', 'e-new');
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.source).toBe('notification');
        expect(where.accountId).toBe('acc-1');
        expect(stubUpdateMock).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 'stub-1' },
            data: expect.objectContaining({ isDeleted: true }),
        }));
    });
    it('MUST-NOT-DEDUP: two identical manual expenses (same amount/currency/date/merchant) both survive — no notification stub to delete', async () => {
        const { service, stubUpdateMock } = makeReconcileHooksService({ stubs: [] });
        await service.reconcileNotificationStub('acc-1', 'e-new');
        expect(stubUpdateMock).not.toHaveBeenCalled();
    });
    it('does nothing when the new expense has no merchant or description', async () => {
        const { service, stubUpdateMock } = makeReconcileHooksService({
            newExpense: { id: 'e-new', amount: 15, currencyCode: 'PLN', date: new Date('2026-06-15'), merchant: null, description: null },
        });
        await service.reconcileNotificationStub('acc-1', 'e-new');
        expect(stubUpdateMock).not.toHaveBeenCalled();
    });
    it('does nothing when no stub payee matches', async () => {
        const { service, stubUpdateMock } = makeReconcileHooksService({
            stubs: [{ id: 'stub-1', merchant: 'Biedronka', description: 'Biedronka' }],
        });
        await service.reconcileNotificationStub('acc-1', 'e-new');
        expect(stubUpdateMock).not.toHaveBeenCalled();
    });
    it('does not call reconcileNotificationStub via onExpenseCreated when the new expense source is notification', async () => {
        const { service } = makeReconcileHooksService();
        const reconcileSpy = jest.spyOn(service, 'reconcileNotificationStub');
        await service.onExpenseCreated('acc-1', 'u1', { id: 'e-new', amount: 15, currencyCode: 'PLN', source: 'notification' }, []);
        await new Promise((r) => setImmediate(r));
        expect(reconcileSpy).not.toHaveBeenCalled();
    });
    it('does not silently delete the push stub for a receipt scan — it is offered as a merge instead (ABA-625)', async () => {
        const { service, anomalyService } = makeReconcileHooksService();
        const reconcileSpy = jest.spyOn(service, 'reconcileNotificationStub');
        await service.onExpenseCreated('acc-1', 'u1', { id: 'e-new', amount: 15, currencyCode: 'PLN', source: 'ocr' }, []);
        await new Promise((r) => setImmediate(r));
        expect(reconcileSpy).not.toHaveBeenCalled();
        expect(anomalyService.checkExpense).toHaveBeenCalledWith('acc-1', 'u1', 'e-new');
    });
});
function makeHooksService(overrides = {}) {
    const prisma = {
        expense: {
            findFirst: jest.fn().mockResolvedValue(overrides.stubLookupResult ?? null),
            findMany: jest.fn().mockResolvedValue([]),
            update: jest.fn().mockResolvedValue({}),
        },
    };
    const cacheService = {
        delByPrefix: jest.fn().mockResolvedValue(undefined),
        del: jest.fn().mockResolvedValue(undefined),
    };
    const anomalyService = {
        checkExpense: jest.fn().mockResolvedValue(undefined),
        dismissForExpense: jest.fn().mockResolvedValue(undefined),
    };
    const service = new expense_created_hooks_service_1.ExpenseCreatedHooksService(prisma, anomalyService, cacheService, overrides.familyFeed, overrides.communityPrices, overrides.shieldTracking, overrides.productRules);
    return { service, prisma, cacheService, anomalyService };
}
describe('onExpenseCreated', () => {
    const baseExpense = { id: 'e-1', amount: 15, currencyCode: 'PLN', source: 'manual' };
    it('fires anomalyService.checkExpense for a new expense', async () => {
        const { service, anomalyService } = makeHooksService();
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(anomalyService.checkExpense).toHaveBeenCalledWith('a1', 'u1', 'e-1');
    });
    it('records a family-feed event with the expense amount and currency', async () => {
        const familyFeed = { recordEvent: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ familyFeed });
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(familyFeed.recordEvent).toHaveBeenCalledWith('a1', 'u1', 'EXPENSE_ADDED', 'e-1', {
            amount: 15,
            currency: 'PLN',
        });
    });
    it('never throws when familyFeed is not injected (optional dependency)', async () => {
        const { service } = makeHooksService();
        await expect(service.onExpenseCreated('a1', 'u1', baseExpense, [])).resolves.toBeUndefined();
    });
    it('contributes to the community price corpus', async () => {
        const communityPrices = { recordContribution: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ communityPrices });
        await service.onExpenseCreated('a1', 'u1', baseExpense, [], { scanAttestation: 'tok' });
        await new Promise((r) => setImmediate(r));
        expect(communityPrices.recordContribution).toHaveBeenCalledWith('a1', 'u1', 'e-1', 'tok');
    });
    it('passes no attestation when the create carried none (so nothing can contribute)', async () => {
        const communityPrices = { recordContribution: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ communityPrices });
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(communityPrices.recordContribution).toHaveBeenCalledWith('a1', 'u1', 'e-1', undefined);
    });
    it('fires inflation-shield reconcilePurchase after a new expense', async () => {
        const shieldTracking = { reconcilePurchase: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ shieldTracking });
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(shieldTracking.reconcilePurchase).toHaveBeenCalledWith('a1', 'e-1');
    });
    it('invalidates the shield cache for the account', async () => {
        const { service, cacheService } = makeHooksService();
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(cacheService.delByPrefix).toHaveBeenCalledWith('shield:a1:');
    });
    it('teaches a product rule for every learnable item', async () => {
        const productRules = { upsertRules: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ productRules });
        await service.onExpenseCreated('a1', 'u1', baseExpense, [
            { ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' },
        ]);
        await new Promise((r) => setImmediate(r));
        expect(productRules.upsertRules).toHaveBeenCalledWith('a1', [
            { ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' },
        ]);
    });
    it('does not call productRules.upsertRules when there are no learnable items', async () => {
        const productRules = { upsertRules: jest.fn().mockResolvedValue(undefined) };
        const { service } = makeHooksService({ productRules });
        await service.onExpenseCreated('a1', 'u1', baseExpense, []);
        await new Promise((r) => setImmediate(r));
        expect(productRules.upsertRules).not.toHaveBeenCalled();
    });
    it('never rejects even when productRules.upsertRules rejects', async () => {
        const productRules = { upsertRules: jest.fn().mockRejectedValue(new Error('boom')) };
        const { service } = makeHooksService({ productRules });
        let unhandled;
        const onUnhandledRejection = (reason) => {
            unhandled = reason;
        };
        process.on('unhandledRejection', onUnhandledRejection);
        try {
            await expect(service.onExpenseCreated('a1', 'u1', baseExpense, [{ ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' }])).resolves.toBeUndefined();
            expect(productRules.upsertRules).toHaveBeenCalled();
            await new Promise((resolve) => setImmediate(resolve));
            expect(unhandled).toBeUndefined();
        }
        finally {
            process.off('unhandledRejection', onUnhandledRejection);
        }
    });
    it('never rejects even when every optional dependency rejects', async () => {
        const familyFeed = { recordEvent: jest.fn().mockRejectedValue(new Error('feed down')) };
        const communityPrices = { recordContribution: jest.fn().mockRejectedValue(new Error('cp down')) };
        const shieldTracking = { reconcilePurchase: jest.fn().mockRejectedValue(new Error('shield down')) };
        const productRules = { upsertRules: jest.fn().mockRejectedValue(new Error('rules down')) };
        const { service, anomalyService } = makeHooksService({
            familyFeed,
            communityPrices,
            shieldTracking,
            productRules,
        });
        anomalyService.checkExpense.mockRejectedValue(new Error('anomaly down'));
        await expect(service.onExpenseCreated('a1', 'u1', baseExpense, [{ ruleKey: 'x', categoryId: 'c-1' }])).resolves.toBeUndefined();
        await new Promise((r) => setImmediate(r));
    });
});
describe('onExpenseCreated wallet currency registration', () => {
    function makeService() {
        const prisma = { expense: { findFirst: jest.fn().mockResolvedValue(null) } };
        const cacheService = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined) };
        const ensureCurrencies = jest.fn().mockResolvedValue(undefined);
        const service = new expense_created_hooks_service_1.ExpenseCreatedHooksService(prisma, anomalyService, cacheService, undefined, undefined, undefined, undefined, { ensureCurrencies });
        return { service, ensureCurrencies };
    }
    it('registers the expense currency so the wallet can show a card for it', async () => {
        const { service, ensureCurrencies } = makeService();
        await service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 20, currencyCode: 'USD', source: 'manual' }, []);
        expect(ensureCurrencies).toHaveBeenCalledWith('acc-1', 'user-1', ['USD']);
    });
    it('does not fail the create when registering the currency rejects', async () => {
        const { service, ensureCurrencies } = makeService();
        ensureCurrencies.mockRejectedValue(new Error('db down'));
        await expect(service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 20, currencyCode: 'USD', source: 'manual' }, [])).resolves.toBeUndefined();
    });
});
describe('onExpenseCreated — merge a receipt into the bank copy', () => {
    const flush = () => new Promise((r) => setImmediate(r));
    function make(bankRow) {
        const prisma = { expense: { findFirst: jest.fn().mockResolvedValue(bankRow), findMany: jest.fn(), update: jest.fn() } };
        const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined) };
        const cacheService = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        const crossAccount = { mergeExpenses: jest.fn().mockResolvedValue({}) };
        const service = new expense_created_hooks_service_1.ExpenseCreatedHooksService(prisma, anomalyService, cacheService, undefined, undefined, undefined, undefined, undefined, crossAccount);
        return { service, prisma, anomalyService, crossAccount };
    }
    it('keeps the receipt, folds in the bank row, then runs the anomaly check', async () => {
        const { service, prisma, anomalyService, crossAccount } = make({ id: 'bank-srv' });
        await service.onExpenseCreated('acc-1', 'u-1', { id: 'rcpt', amount: 10, currencyCode: 'PLN', source: 'ocr' }, [], {
            mergeWithExpenseId: 'bank-cli',
        });
        await flush();
        const where = prisma.expense.findFirst.mock.calls[0][0].where;
        expect(where).toMatchObject({ accountId: 'acc-1', isDeleted: false, source: { in: ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack'] } });
        expect(where.OR).toEqual([{ id: 'bank-cli' }, { clientId: 'bank-cli' }]);
        expect(crossAccount.mergeExpenses).toHaveBeenCalledWith('acc-1', 'u-1', { keepId: 'rcpt', mergeId: 'bank-srv' });
        expect(crossAccount.mergeExpenses.mock.invocationCallOrder[0]).toBeLessThan(anomalyService.checkExpense.mock.invocationCallOrder[0]);
    });
    it('never folds a row that is not mergeable (another receipt or an API row)', async () => {
        const { service, crossAccount } = make(null);
        await service.onExpenseCreated('acc-1', 'u-1', { id: 'rcpt', amount: 10, currencyCode: 'PLN', source: 'ocr' }, [], {
            mergeWithExpenseId: 'other-receipt',
        });
        await flush();
        expect(crossAccount.mergeExpenses).not.toHaveBeenCalled();
    });
    it('ignores the request from anything but a receipt scan', async () => {
        const { service, prisma, crossAccount } = make({ id: 'bank-srv' });
        prisma.expense.findMany.mockResolvedValue([]);
        await service.onExpenseCreated('acc-1', 'u-1', { id: 'm', amount: 10, currencyCode: 'PLN', source: 'manual' }, [], {
            mergeWithExpenseId: 'bank-srv',
        });
        await flush();
        expect(crossAccount.mergeExpenses).not.toHaveBeenCalled();
    });
});
describe('onExpenseCreated budget mirror trigger', () => {
    function makeService() {
        const prisma = { expense: { findFirst: jest.fn().mockResolvedValue(null) } };
        const cacheService = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        const anomalyService = { checkExpense: jest.fn().mockResolvedValue(undefined) };
        const afterPersonalWrite = jest.fn();
        const service = new expense_created_hooks_service_1.ExpenseCreatedHooksService(prisma, anomalyService, cacheService, undefined, undefined, undefined, undefined, undefined, undefined, { afterPersonalWrite });
        return { service, afterPersonalWrite, anomalyService };
    }
    const flush = () => new Promise((r) => setImmediate(r));
    it('runs the matcher for the account after the anomaly check', async () => {
        const { service, afterPersonalWrite, anomalyService } = makeService();
        await service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 200, currencyCode: 'PLN', source: 'notification' }, []);
        await flush();
        expect(afterPersonalWrite).toHaveBeenCalledWith('acc-1', 'user-1');
        expect(anomalyService.checkExpense.mock.invocationCallOrder[0]).toBeLessThan(afterPersonalWrite.mock.invocationCallOrder[0]);
    });
    it('never for a share row the mirror wrote itself', async () => {
        const { service, afterPersonalWrite } = makeService();
        await service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 50, currencyCode: 'PLN', source: 'group' }, []);
        await flush();
        expect(afterPersonalWrite).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=expense-created-hooks.service.spec.js.map