"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const request = require("supertest");
const trip_settle_up_controller_1 = require("./trip-settle-up.controller");
const trip_settle_up_service_1 = require("./trip-settle-up.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const trip_archived_guard_1 = require("../accounts/guards/trip-archived.guard");
const passThroughGuard = {
    canActivate: (ctx) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { id: 'user-1' };
        req.accountId = 'account-1';
        req.accountRole = 'owner';
        return true;
    },
};
const archivedTripGuard = {
    canActivate: () => {
        throw new common_1.ForbiddenException('This trip is archived and can no longer be modified');
    },
};
describe('TripSettleUpController routing — TripArchivedGuard placement', () => {
    let app;
    const tripSettleUpService = {
        createPayment: jest.fn().mockResolvedValue({ id: 'txn-1' }),
        confirmPayment: jest.fn().mockResolvedValue({ id: 'txn-1', status: 'confirmed' }),
        getBalances: jest.fn().mockResolvedValue({}),
    };
    async function buildApp(tripArchivedOverride) {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [trip_settle_up_controller_1.TripSettleUpController],
            providers: [{ provide: trip_settle_up_service_1.TripSettleUpService, useValue: tripSettleUpService }],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .overrideGuard(trip_archived_guard_1.TripArchivedGuard)
            .useValue(tripArchivedOverride)
            .compile();
        const application = moduleRef.createNestApplication();
        await application.init();
        return application;
    }
    afterEach(async () => {
        jest.clearAllMocks();
        if (app)
            await app.close();
    });
    it('POST /accounts/:id/settle-up/pay is blocked with 403 once the trip is archived', async () => {
        app = await buildApp(archivedTripGuard);
        const res = await request(app.getHttpServer())
            .post('/accounts/account-1/settle-up/pay')
            .send({ fromUserId: 'user-1', toUserId: 'user-2', amount: 10 });
        expect(res.status).toBe(403);
        expect(tripSettleUpService.createPayment).not.toHaveBeenCalled();
    });
    it('POST /accounts/:id/settle-up/pay succeeds when the trip is not archived', async () => {
        app = await buildApp({ canActivate: () => true });
        const res = await request(app.getHttpServer())
            .post('/accounts/account-1/settle-up/pay')
            .send({ fromUserId: 'user-1', toUserId: 'user-2', amount: 10 });
        expect(res.status).toBe(201);
        expect(tripSettleUpService.createPayment).toHaveBeenCalledTimes(1);
    });
    it('PATCH /accounts/:id/settle-up/:txnId/confirm is NOT blocked by TripArchivedGuard — confirming a pending payment must not be strandable by archiving the trip', async () => {
        app = await buildApp(archivedTripGuard);
        const res = await request(app.getHttpServer()).patch('/accounts/account-1/settle-up/txn-1/confirm');
        expect(res.status).toBe(200);
        expect(tripSettleUpService.confirmPayment).toHaveBeenCalledWith('account-1', 'txn-1', 'user-1');
    });
});
//# sourceMappingURL=trip-settle-up.controller.spec.js.map