"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const request = require("supertest");
const incomes_controller_1 = require("./incomes.controller");
const incomes_service_1 = require("./incomes.service");
const income_bulk_service_1 = require("./income-bulk.service");
const income_refund_service_1 = require("./income-refund.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const passThroughGuard = {
    canActivate: (ctx) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { id: 'user-1' };
        req.accountId = 'account-1';
        req.accountRole = 'owner';
        return true;
    },
};
describe('IncomesController routing', () => {
    let app;
    const incomesService = {
        update: jest.fn().mockResolvedValue({ id: 'inc-123', currencyCode: 'PLN' }),
        findOne: jest.fn(),
    };
    const incomeBulkService = {
        bulkUpdate: jest.fn().mockResolvedValue({ updated: 2 }),
    };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [incomes_controller_1.IncomesController],
            providers: [
                { provide: incomes_service_1.IncomesService, useValue: incomesService },
                { provide: income_bulk_service_1.IncomeBulkService, useValue: incomeBulkService },
                { provide: income_refund_service_1.IncomeRefundService, useValue: {} },
                { provide: transaction_revisions_service_1.TransactionRevisionsService, useValue: { list: jest.fn() } },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .compile();
        app = moduleRef.createNestApplication();
        app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    beforeEach(() => jest.clearAllMocks());
    it('PATCH /incomes/bulk routes to bulkUpdate (not update with id="bulk")', async () => {
        const res = await request(app.getHttpServer())
            .patch('/incomes/bulk')
            .send({ ids: ['a', 'b'], categoryId: 'cat-1' });
        expect(res.status).toBe(200);
        expect(incomeBulkService.bulkUpdate).toHaveBeenCalledTimes(1);
        const [accountIdArg, dtoArg] = incomeBulkService.bulkUpdate.mock.calls[0];
        expect(accountIdArg).toBe('account-1');
        expect(dtoArg).toMatchObject({ ids: ['a', 'b'], categoryId: 'cat-1' });
        expect(incomesService.update).not.toHaveBeenCalled();
    });
    it('PATCH /incomes/:id still routes to update for a real id', async () => {
        const res = await request(app.getHttpServer())
            .patch('/incomes/inc-123')
            .send({ amount: 10 });
        expect(res.status).toBe(200);
        expect(incomesService.update).toHaveBeenCalledTimes(1);
        expect(incomesService.update.mock.calls[0][1]).toBe('inc-123');
        expect(incomeBulkService.bulkUpdate).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=incomes.controller.spec.js.map