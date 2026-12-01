"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const request = require("supertest");
const expenses_controller_1 = require("./expenses.controller");
const expenses_service_1 = require("./expenses.service");
const expense_bulk_service_1 = require("./expense-bulk.service");
const expense_cross_account_service_1 = require("./expense-cross-account.service");
const budget_alert_service_1 = require("../budgets/budget-alert.service");
const shared_activity_service_1 = require("../notifications/shared-activity.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const constants_1 = require("@nestjs/common/constants");
const passThroughGuard = {
    canActivate: (ctx) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { id: 'user-1' };
        req.accountId = 'account-1';
        req.accountRole = 'owner';
        return true;
    },
};
describe('ExpensesController routing', () => {
    let app;
    const expensesService = {
        update: jest.fn().mockResolvedValue({ id: 'exp-123', currencyCode: 'PLN' }),
        findOne: jest.fn(),
        create: jest.fn().mockResolvedValue({ expense: { id: 'exp-new' }, isNew: false }),
        getReceiptParts: jest.fn().mockResolvedValue([]),
        saveReceiptParts: jest.fn().mockResolvedValue({ success: true }),
    };
    const expenseBulkService = {
        bulkUpdate: jest.fn().mockResolvedValue({ updated: 2 }),
    };
    const expenseCrossAccountService = {
        mergeExpenses: jest.fn().mockResolvedValue({ keptId: 'a', mergedId: 'b' }),
        moveToAccount: jest.fn().mockResolvedValue({ id: 'exp-1', accountId: 'acc-2', categoryId: null }),
    };
    const budgetAlertService = {
        checkBudgetsForAccount: jest.fn().mockResolvedValue(undefined),
    };
    const sharedActivityService = {
        notifyExpenseCreated: jest.fn().mockResolvedValue(undefined),
    };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [expenses_controller_1.ExpensesController],
            providers: [
                { provide: expenses_service_1.ExpensesService, useValue: expensesService },
                { provide: expense_bulk_service_1.ExpenseBulkService, useValue: expenseBulkService },
                { provide: expense_cross_account_service_1.ExpenseCrossAccountService, useValue: expenseCrossAccountService },
                { provide: budget_alert_service_1.BudgetAlertService, useValue: budgetAlertService },
                { provide: shared_activity_service_1.SharedActivityService, useValue: sharedActivityService },
                { provide: transaction_revisions_service_1.TransactionRevisionsService, useValue: { list: jest.fn() } },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .overrideGuard(trip_archived_guard_1.TripArchivedGuard)
            .useValue({ canActivate: () => true })
            .compile();
        app = moduleRef.createNestApplication();
        app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    beforeEach(() => jest.clearAllMocks());
    it('PATCH /expenses/bulk routes to bulkUpdate (not update with id="bulk")', async () => {
        const res = await request(app.getHttpServer())
            .patch('/expenses/bulk')
            .send({ ids: ['a', 'b'], isDeleted: true });
        expect(res.status).toBe(200);
        expect(expenseBulkService.bulkUpdate).toHaveBeenCalledTimes(1);
        const [accountIdArg, dtoArg] = expenseBulkService.bulkUpdate.mock.calls[0];
        expect(accountIdArg).toBe('account-1');
        expect(dtoArg).toMatchObject({ ids: ['a', 'b'], isDeleted: true });
        expect(expensesService.update).not.toHaveBeenCalled();
    });
    it('PATCH /expenses/:id still routes to update for a real id', async () => {
        const res = await request(app.getHttpServer())
            .patch('/expenses/exp-123')
            .send({ amount: 10 });
        expect(res.status).toBe(200);
        expect(expensesService.update).toHaveBeenCalledTimes(1);
        expect(expensesService.update.mock.calls[0][1]).toBe('exp-123');
        expect(expenseBulkService.bulkUpdate).not.toHaveBeenCalled();
    });
    describe('receipt parts', () => {
        const img = Buffer.from('jpeg').toString('base64');
        const createBody = {
            localId: '11111111-1111-4111-8111-111111111111',
            amount: 8,
            currencyCode: 'PLN',
            date: '2026-11-01',
            source: 'ocr',
            receiptImageBase64: img,
            receiptImageParts: [{ imageBase64: img, mimeType: 'image/jpeg' }],
        };
        it('POST /expenses accepts receiptImageParts through the global ValidationPipe', async () => {
            const res = await request(app.getHttpServer()).post('/expenses').send(createBody);
            expect(res.status).toBe(201);
            expect(expensesService.create.mock.calls.at(-1)[2].receiptImageParts).toEqual([
                { imageBase64: img, mimeType: 'image/jpeg' },
            ]);
        });
        it('POST /expenses rejects 4 extra parts, a PDF part, and an unknown part field', async () => {
            const p = { imageBase64: img, mimeType: 'image/jpeg' };
            for (const receiptImageParts of [
                [p, p, p, p],
                [{ ...p, mimeType: 'application/pdf' }],
                [{ ...p, extra: 1 }],
            ]) {
                const res = await request(app.getHttpServer()).post('/expenses').send({ ...createBody, receiptImageParts });
                expect(res.status).toBe(400);
            }
        });
        it('GET /expenses/:id/receipt-parts routes with the account id', async () => {
            const res = await request(app.getHttpServer()).get('/expenses/local-1/receipt-parts');
            expect(res.status).toBe(200);
            expect(expensesService.getReceiptParts).toHaveBeenCalledWith('account-1', 'local-1', undefined);
        });
        it('GET /expenses/:id/receipt-parts?from=2 passes the filter through', async () => {
            const res = await request(app.getHttpServer()).get('/expenses/local-1/receipt-parts?from=2');
            expect(res.status).toBe(200);
            expect(expensesService.getReceiptParts).toHaveBeenLastCalledWith('account-1', 'local-1', 2);
        });
        it('PUT /expenses/:id/receipt-parts validates 1-4 parts and routes', async () => {
            const p = { imageBase64: img, mimeType: 'image/png' };
            const ok = await request(app.getHttpServer()).put('/expenses/local-1/receipt-parts').send({ parts: [p, p] });
            expect(ok.status).toBe(200);
            expect(expensesService.saveReceiptParts).toHaveBeenCalledWith('account-1', 'local-1', [p, p]);
            for (const parts of [[], [p, p, p, p, p]]) {
                const bad = await request(app.getHttpServer()).put('/expenses/local-1/receipt-parts').send({ parts });
                expect(bad.status).toBe(400);
            }
        });
        it('PUT /expenses/:id/receipt-parts is viewer-blocked', async () => {
            const guards = Reflect.getMetadata(constants_1.GUARDS_METADATA, expenses_controller_1.ExpensesController.prototype.saveReceiptParts) ?? [];
            expect(guards.some((g) => g instanceof account_role_guard_1.ViewerBlockGuard)).toBe(true);
        });
    });
});
//# sourceMappingURL=expenses.controller.spec.js.map